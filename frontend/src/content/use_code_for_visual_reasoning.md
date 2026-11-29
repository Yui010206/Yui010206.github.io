# Use Code for Visual Reasoning at Pixel Space

*Shoubin Yu · November 2026*

---

> **TL;DR.** We use code for visual reasoning at pixel space, where the answer to a problem is itself a video. A model looks at the first frame, writes a program, and the program draws the answer. We tried closed models inside a harness that we designed, and we also fine-tuned a small open model that runs locally. In both settings a code agent turns out to be very good at it. The reason is that it splits one hard task into four easier ones: perceiving the scene, reasoning about it, executing the change, and rendering the result.

Show a model a grid with an agent and a goal, and ask it to walk the agent there along the shortest path. There are two ways to answer. One is to paint the next frames and hope the agent lands in the right cell. The other is to write a short program that works out the path and then draws it. Both answers end in pixel space, as a video. Only the first does its reasoning there.

This post is about the second way. On a benchmark built for video generation models, a language model that writes code scores **0.80**. The strongest off-the-shelf video generation model we compare with scores **0.50**. A small open model that we trained to write the same kind of program reaches **0.63**. The recipe is small enough to explain in a few paragraphs.

## The task

[VBVR](https://arxiv.org/abs/2602.20159) and its successor [VBVR-Pro](https://arxiv.org/abs/2608.26105) test reasoning through video. Every problem is one image and one instruction: move the agent along the shortest path, sort the shapes by size, complete the pattern, slide the tiles into order. The answer is a short video that takes the scene from that first frame to the solved state, and a rule-based scorer compares it with the ground truth.

A video generation model has to produce the new state directly in pixels. But the instruction is really a request to update a state: this object moves there, that cell changes colour. Pixels are one way to hold a state. Code is another.

## Codify first, then compute

The model does not answer with a video. It answers with one program in two phases. Phase 1 writes the first frame down as a state and draws it back, so the reading of the scene can be checked on its own. Phase 2 solves the task on that state.

The system has two parts. The **code agent** is the language model that writes the program. The **harness** is the fixed code around it: tools that measure the frame, a sandbox that runs the program, a check on what it draws, and a renderer. We wrote the harness once. It is the same for every task and every model.

Here is one problem from VBVR-Pro, start to finish. The instruction: *move the yellow agent from the blue square to the red square along the shortest path, without entering a cell marked with a black X.*

**1. Measure.** Before the code agent is called, the harness reads the frame with classic vision tools: shapes with their colours and boxes, grid lines, maze walls, text. Nothing is learned here. For this frame the tools report a 10 × 10 grid with a pitch of 93 pixels and eight occupied cells.

**2. Codify.** The code agent, here Gemini 3.8 Flash, gets the frame, the instruction and the measurements, and writes the program. Phase 1 turns the frame into an explicit state. There is no fixed schema: the agent chooses whatever this task needs. Here it needs very little.

```json
{"width": 1024, "height": 1024, "grid_start": 47, "cell_size": 93,
 "rows": 10, "cols": 10, "start": [0, 3], "goal": [8, 8],
 "obstacles": [[9, 4], [8, 3], [6, 9], [6, 1], [4, 5], [2, 7]],
 "agent_pos": [0.5, 3.5]}
```

The program must also be able to draw this state. The harness runs that drawing in a clean directory, where the image no longer exists, and compares the result with the real frame. Here about 2% of the pixels differ, all on the edges of lines and shapes. If the drawing were wrong, we would know the scene was misread before any reasoning starts.

{{figure:check}}

**3. Solve.** Phase 2 computes on the state. For this problem the reasoning is a breadth-first search, exactly as the agent wrote it:

```python
def solve(state):
    start = tuple(state["start"])
    goal = tuple(state["goal"])
    obstacles = set(tuple(o) for o in state["obstacles"])

    # BFS for shortest path
    queue = deque([[start]])
    visited = {start}
    path = []

    while queue:
        curr_path = queue.popleft()
        curr = curr_path[-1]
        if curr == goal:
            path = curr_path
            break
        r, c = curr
        # Explore 4-neighbors: Down, Right, Up, Left
        neighbors = [(r + 1, c), (r, c + 1), (r - 1, c), (r, c - 1)]
        for nr, nc in neighbors:
            if 0 <= nr < state["rows"] and 0 <= nc < state["cols"]:
                if (nr, nc) not in obstacles and (nr, nc) not in visited:
                    visited.add((nr, nc))
                    queue.append(curr_path + [(nr, nc)])

    # Generate key states along path
    key_states = []
    for r, c in path:
        ks = dict(state)
        ks["agent_pos"] = [r + 0.5, c + 0.5]
        key_states.append(ks)

    return key_states
```

**4. Render.** The harness draws every key state with the same drawing function, fills in the frames between them, and writes the video.

{{figure:video}}

That is the whole method: one call to the agent and one run of its program. The agent never sees the ground truth or the output of its own code. For the main results below, nothing is trained.

Notice who did what. The tools and the agent perceived the scene. The agent reasoned, by writing a search. The computer executed it. A plain drawing function rendered it. A video generation model has to do all four at once, in pixels, and a slip in any one of them spoils the video. Here each step is small, and each leaves something behind that can be checked: a state, a redrawn frame, a path.

The prompt insists on two rules. *Measure once*: everything visible is measured when the state is built, and from then on drawing and solving read the state, never the image. *Change only what the instruction changes*: no arrows, captions or markers that the task did not ask for.

Not every program writes the whole scene down as this one does. In about two thirds of the problems, Gemini's program also keeps a large part of the frame as an image layer, typically the unchanged background, and makes explicit only what the task touches.

## Results

VBVR-Pro has 500 test problems: 100 tasks with five problems each. Half of the tasks are in-domain: they are also in the benchmark's training set. The other half are out-of-domain. The split only matters for a model that was trained on that set.

{{figure:results}}

- **The gap is large.** Seedance 2.0, the strongest of the five video generation models, scores 0.499. The same problems answered through code reach 0.802 with Gemini 3.8 Flash.
- **It is not one kind of task.** With Gemini 3.8 Flash, code is ahead of every video generation model in all five categories, on both splits.
- **The language model matters.** With GPT-5.6 Luna, which we ran at low reasoning effort, the score is 0.568. Its programs produced no video for 97 of the 500 problems (16 for Gemini), and scored lower on the rest. The harness is the same in both runs, so the difference is the agent.
- **It can be learned.** The two Qwen rows are a small open model that we trained to be the code agent. That story comes after the videos.

{{figure:table}}

## What the videos look like (Gemini 3.8 Flash, zero-shot)

These clips are zero-shot results of Gemini 3.8 Flash on VBVR-Pro, taken from the same run as the chart. Nothing was trained and the agent saw no solved examples: it wrote one program per problem.

{{figure:gallery}}

Code gives these answers a few properties for free. The result is exact, because it was computed. What should not move does not move, because nothing redraws it. And the answer is easy to check, because it is a number in a state and not a pattern in pixels.

## Training our own code agent

Everything above uses closed models as they are. Can a small open model, one that runs on our own machines, become the code agent? We keep the harness exactly as it is and train only the agent, Qwen3.8-27B, in two stages.

**1. Supervised fine-tuning (SFT).** We ran the pipeline above with Gemini 3.8 Flash on problems from the training sets of VBVR and VBVR-Pro, where the ground truth is known. We kept only the programs that pass every check: the redrawn first frame matches the real one, no large piece of the frame is pasted back as an image, and the video agrees with the ground truth. Together with programs from templates that we wrote for about thirty tasks, this gives about 4,000 examples. Qwen is fine-tuned on them with LoRA.

**2. Reinforcement learning (RL).** Then the agent practises on the same training problems. It writes eight programs for one problem. The harness runs and scores each of them, and the programs that score above the average of the eight become more likely (GRPO).

### Code makes the reward easy

RL needs a score for every attempt, and this is where the code format pays off most. The harness does not have to wait for the finished video. It grades a program step by step:

| What the harness checks | Reward |
|---|---|
| Phase 1 runs: the program builds a state and draws it | 0.05 |
| The drawing matches the first frame, without pasting it | up to 0.15 |
| Phase 2 runs and produces a video | 0.10 |
| The video matches the ground truth | up to 0.70 |

Every row is a cheap, automatic check, and the first three need no ground truth at all. Because the answer is a program and a state rather than pixels, the harness can also look inside it and see whether the frame was described or just pasted back. A program that does not parse, crashes at the start, pastes the frame back as an image or returns a frozen video gets nothing. A program that gets half-way gets partial credit, so there is almost always something to learn from. And one attempt costs about two thousand tokens and a few seconds of CPU.

A diffusion model offers far less to hold on to. Its output is pixels. There is no program that can fail to run, no state to compare with the frame, no intermediate result to check. The only thing left to grade is the finished video, and every attempt costs a whole video to sample. This is why we think a code agent is much easier to train with RL than a video generation model.

The same checks keep working after training. If the agent writes four programs for a test problem, the harness can choose one without knowing the answer: the program must produce a video, and its redrawn first frame must match best. That alone lifts the score from 0.631 to 0.695.

{{figure:qwen}}

- **RL is what makes it work.** After SFT the score is 0.450, below Seedance 2.0. After RL it is 0.631. More programs run (453 of the 500 problems get a video, up from 380), and the videos they make are better.
- **It transfers.** None of the 50 out-of-domain tasks is in the training data. RL still lifts the out-of-domain score from 0.494 to 0.636, beside 0.406 to 0.625 in-domain.
- **The reward shapes how the agent works, not only what it answers.** Pasting the frame back is visible in a program, so we could refuse to reward it. Only 2 of the trained agent's 453 videos keep a large part of the frame as an image. For Gemini, used as it is, it was about two thirds. The trained agent's redrawn first frame still differs from the real one in only 0.4% of the pixels for the median problem.
- **The reward has to be exact.** RL on all training problems, most of them scored by pixel overlap, stopped helping at about 0.57. The rest of the gain came from the problems whose task has a rule-based scorer.

Two notes on these numbers. A second RL run with a simpler schedule lands at 0.61, so a difference of a few hundredths on 500 problems is noise. And Gemini, the teacher, is still well ahead at 0.802.

## Where it breaks

{{figure:misses}}

- **When the scene is hard to write down.** A 3D shape seen from one side, spinning objects and chains of falling dominoes are among the lowest-scoring tasks. The redraw check already tells a lot: when the trained agent's redrawn first frame is within 0.5% of the real one, its videos average 0.76. When it is off by more than 5%, they average 0.41.
- **When the answer is right but drawn differently.** The scorers compare pictures. On one task, marking the longest side of a polygon, Gemini's mark lands within 3 pixels of the ground truth on all five problems, and all five score zero: it draws a small dot where the ground truth draws a ring.
- **When a detail is too thin to count.** The redraw check counts pixels. A thin line that is left out, such as a mirror or a dotted path, changes too few of them to be noticed.
- **When the program does not run.** A video generation model always returns a video. A program can crash, and then there is nothing to score. At least the failure is loud: we know exactly which problems failed, and that is what makes retrying and training possible.

One more caveat. These benchmark images are clean synthetic graphics, which is the easy case for writing a scene down. Real video is much harder, and that is the question behind [VideoCoS](https://videocos.github.io/): when does an executable world state, codified from a real video, help reasoning and generation?

## Takeaway

A video generation model, typically a diffusion transformer (DiT), is asked to do four things in one pass: perceive the scene, reason about what should happen, execute that change, and render the pixels. So the question behind these benchmarks is whether a DiT really reasons, or whether these jobs are better kept apart.

Our results point to keeping them apart. Tools and a language model read the scene into a state. The language model reasons and writes its reasoning down as code. The program executes it. A renderer draws the result. Each part is easier than the whole, and each can be checked, trained and replaced on its own.

This may change as video models improve. But given what agents can already do today, which is to read a scene with tools, write code and run it, we think the decomposed, neural-symbolic approach is the better one.
