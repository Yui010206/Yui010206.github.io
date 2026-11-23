import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { RoomObjectId, RoomResidentId } from '../data'

/** Anything in the room that can be clicked: a topic object or one of the residents. */
export type RoomPickId = RoomObjectId | RoomResidentId

/**
 * A small cut-away cabin in orbit, built from rounded primitives. Ten objects in it stand for research topics.
 * Click one and Shoubin walks over, sets it going, and thinks about it; Piepie the Shiba trots along behind.
 * Units are metres; the floor is the square from -3 to 3 in x and z, the two walls sit at x = -3 and z = -3.
 */

export type RoomOptions = {
  /** Marker colour per object (its stage colour). */
  colors: Record<RoomObjectId, string>
  /** Short name shown next to the pointer. */
  labels: Record<RoomPickId, string>
  /** What Shoubin is thinking about once he has reached it, or null while he is on his way. */
  onThink: (id: RoomPickId | null) => void
  /** The thought bubble. The scene only moves it; the page fills it. */
  bubble: HTMLElement
}

export type RoomHandle = {
  /** Send Shoubin to an object, as if it had been clicked. */
  go: (id: RoomPickId) => void
  dispose: () => void
}

const P = {
  wall: 0xe9edfb,
  trim: 0xc9d1f2,
  white: 0xf7f9ff,
  slab: 0x8f9ac4,
  wood: 0xdde3f6,
  woodDark: 0x8f9bc6,
  mint: 0x9fe3d2,
  sky: 0x9fd2ff,
  coral: 0xff9f9a,
  lilac: 0xc9b8ff,
  sun: 0xffe08a,
  leaf: 0x86d9a4,
  leafDark: 0x5fc58c,
  pot: 0xf2f4ff,
  ink: 0x3f4674,
  screen: 0x262b4a,
  rug: 0xbcb6f6,
  glow: 0x9ff3ff,
}

const HOME = { az: 45, el: 31, zoom: 1 }
const PLAN = { az: 0, el: 82, zoom: 1.06 }

const ease = (v: number) => {
  const u = Math.max(0, Math.min(1, v))
  return u * u * (3 - 2 * u)
}
const lerp = (a: number, b: number, u: number) => a + (b - a) * u

export function createRoom(host: HTMLElement, options: RoomOptions): RoomHandle {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.domElement.setAttribute('aria-label', 'A small cabin in orbit. Each object in it stands for a research topic.')
  host.appendChild(renderer.domElement)

  /* the stars behind everything: a plain 2D canvas under the 3D one */
  const sky = document.createElement('canvas')
  sky.className = 'room-sky'
  host.insertBefore(sky, host.firstChild)
  const paintSky = (w: number, h: number) => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    sky.width = w * ratio
    sky.height = h * ratio
    const ctx = sky.getContext('2d') as CanvasRenderingContext2D
    ctx.scale(ratio, ratio)
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (const [x, y, r, color] of [
      [0.16, 0.24, 0.42, 'rgba(126,104,255,0.30)'],
      [0.84, 0.68, 0.46, 'rgba(64,196,214,0.20)'],
      [0.7, 0.12, 0.3, 'rgba(255,128,170,0.16)'],
    ] as const) {
      const cloud = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w)
      cloud.addColorStop(0, color)
      cloud.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = cloud
      ctx.fillRect(0, 0, w, h)
    }
    for (let i = 0; i < Math.round((w * h) / 3200); i++) {
      const size = random() < 0.12 ? 2.2 : random() * 1.1 + 0.4
      ctx.globalAlpha = 0.35 + random() * 0.65
      ctx.fillStyle = random() < 0.15 ? '#ffe9a8' : random() < 0.3 ? '#bcd7ff' : '#ffffff'
      ctx.beginPath()
      ctx.arc(random() * w, random() * h, size / 2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  const tag = document.createElement('div')
  tag.className = 'room-tag'
  host.appendChild(tag)

  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-5, 5, 4, -4, 0.1, 60)
  const target = new THREE.Vector3(0, 1.36, 0)

  scene.add(new THREE.HemisphereLight(0xf6f8ff, 0xcfd4ef, 1.8))
  const sun = new THREE.DirectionalLight(0xfdfbff, 2.9)
  sun.position.set(5.5, 9, 7.5)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 5
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 })
  sun.shadow.camera.updateProjectionMatrix()
  scene.add(sun)
  const fill = new THREE.DirectionalLight(0xffd3ea, 0.7)
  fill.position.set(-4, 5, 6)
  scene.add(fill)

  /* ── building blocks ─────────────────────────────────── */
  const materials = new Map<string, THREE.MeshStandardMaterial>()
  const mat = (color: number, roughness = 0.84) => {
    const key = `${color}-${roughness}`
    let m = materials.get(key)
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness })
      materials.set(key, m)
    }
    return m
  }
  const solid = <T extends THREE.Mesh>(mesh: T) => {
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }
  const box = (w: number, h: number, d: number, color: number, r = 0.05) =>
    solid(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat(color)))
  const cyl = (rTop: number, rBottom: number, h: number, color: number, segments = 36) =>
    solid(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), mat(color)))
  const ball = (r: number, color: number) => solid(new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat(color)))
  const put = <T extends THREE.Object3D>(parent: THREE.Object3D, child: T, x: number, y: number, z: number) => {
    child.position.set(x, y, z)
    parent.add(child)
    return child
  }

  /** A canvas used as a picture: a screen, a painting, a board. */
  const picture = (w: number, h: number) => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    return { ctx, texture, w, h }
  }
  const pane = (pic: { texture: THREE.Texture }, w: number, h: number, lit = true) => {
    const material = lit
      ? new THREE.MeshBasicMaterial({ map: pic.texture, toneMapped: false })
      : new THREE.MeshStandardMaterial({ map: pic.texture, roughness: 0.9 })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material)
    mesh.receiveShadow = !lit
    return mesh
  }
  const round = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
  }

  const groups = {} as Record<RoomPickId, THREE.Group>
  const anchors = {} as Record<RoomPickId, THREE.Vector3>
  const playedAt = {} as Record<RoomPickId, number>
  const updaters: ((time: number) => void)[] = []
  /** Where the toy ball is right now; the dog watches it. */
  const ballAt = new THREE.Vector3()
  const object = (id: RoomPickId, x: number, y: number, z: number, markerHeight: number) => {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.userData.id = id
    g.userData.home = g.position.clone()
    scene.add(g)
    groups[id] = g
    anchors[id] = new THREE.Vector3(0, markerHeight, 0)
    playedAt[id] = -100
    return g
  }
  /** Seconds since the object was last played. */
  const since = (id: RoomPickId, time: number) => time - playedAt[id]

  /* ── the shell: a deck, two hull walls with portholes, and what floats outside ── */
  {
    put(scene, box(6.56, 0.4, 6.56, P.slab, 0.16), 0, -0.2, 0)
    const deck = picture(512, 512)
    deck.ctx.fillStyle = '#d9def3'
    deck.ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * 128
      const y = Math.floor(i / 4) * 128
      deck.ctx.fillStyle = (i + Math.floor(i / 4)) % 2 ? 'rgba(255,255,255,0.28)' : 'rgba(150,160,210,0.10)'
      deck.ctx.fillRect(x, y, 128, 128)
      deck.ctx.strokeStyle = 'rgba(120,130,185,0.38)'
      deck.ctx.lineWidth = 3
      deck.ctx.strokeRect(x, y, 128, 128)
      deck.ctx.fillStyle = 'rgba(120,130,185,0.45)'
      for (const [dx, dy] of [[12, 12], [116, 12], [12, 116], [116, 116]]) deck.ctx.fillRect(x + dx - 2, y + dy - 2, 4, 4)
    }
    deck.texture.needsUpdate = true
    const floor = pane(deck, 6.26, 6.26, false)
    floor.rotation.x = -Math.PI / 2
    put(scene, floor, 0, 0.004, 0)

    put(scene, box(0.26, 3.36, 6.56, P.wall, 0.12), -3.15, 1.48, 0)
    put(scene, box(6.56, 3.36, 0.26, P.wall, 0.12), 0, 1.48, -3.15)
    put(scene, box(0.04, 1.02, 6.2, P.trim, 0.01), -3.0, 0.51, 0.04)
    put(scene, box(6.2, 1.02, 0.04, P.trim, 0.01), 0.04, 0.51, -3.0)
    /* a strip of light where the two wall colours meet */
    const strip = new THREE.MeshBasicMaterial({ color: P.glow, toneMapped: false })
    put(scene, new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 6.2), strip), -2.985, 1.05, 0.04)
    put(scene, new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.05, 0.05), strip), 0.04, 1.05, -2.985)

    const pad = picture(256, 256)
    pad.ctx.fillStyle = '#bcb6f6'
    pad.ctx.fillRect(0, 0, 256, 256)
    for (const [r, color] of [
      [118, '#dedbff'],
      [100, '#bcb6f6'],
      [62, '#dedbff'],
      [48, '#a9a2f0'],
    ] as const) {
      pad.ctx.fillStyle = color
      pad.ctx.beginPath()
      pad.ctx.arc(128, 128, r, 0, Math.PI * 2)
      pad.ctx.fill()
    }
    pad.texture.needsUpdate = true
    const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.04, 56), [
      mat(P.rug),
      new THREE.MeshStandardMaterial({ map: pad.texture, roughness: 0.95 }),
      mat(P.rug),
    ])
    rug.receiveShadow = true
    put(scene, rug, 0.45, 0.02, 0.55)

    /* portholes: round windows onto the stars */
    const view = picture(256, 256)
    const sky = view.ctx.createRadialGradient(90, 80, 10, 128, 128, 190)
    sky.addColorStop(0, '#3b3a86')
    sky.addColorStop(1, '#12142f')
    view.ctx.fillStyle = sky
    view.ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 70; i++) {
      view.ctx.fillStyle = i % 9 ? '#ffffff' : '#ffe08a'
      const size = 1 + ((i * 7) % 3)
      view.ctx.fillRect((i * 97) % 256, (i * 53 + ((i * i) % 31)) % 256, size, size)
    }
    view.ctx.fillStyle = '#ffb3a7'
    view.ctx.beginPath()
    view.ctx.arc(176, 168, 36, 0, Math.PI * 2)
    view.ctx.fill()
    view.ctx.strokeStyle = '#c9b8ff'
    view.ctx.lineWidth = 5
    view.ctx.beginPath()
    view.ctx.ellipse(176, 168, 58, 13, -0.35, 0, Math.PI * 2)
    view.ctx.stroke()
    view.texture.needsUpdate = true
    const porthole = (r: number) => {
      const g = new THREE.Group()
      const glass = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ map: view.texture, toneMapped: false }))
      put(g, glass, 0, 0, 0.012)
      put(g, solid(new THREE.Mesh(new THREE.TorusGeometry(r, 0.075, 14, 48), mat(P.white))), 0, 0, 0.03)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        put(g, ball(0.028, P.woodDark), Math.cos(a) * r, Math.sin(a) * r, 0.1)
      }
      return g
    }
    const big = porthole(0.74)
    big.rotation.y = Math.PI / 2
    put(scene, big, -3.0, 2.1, 1.35)
    put(scene, porthole(0.46), 2.3, 2.42, -3.0)

    /* a plant under glass in the front corner */
    const plant = new THREE.Group()
    put(plant, cyl(0.28, 0.24, 0.36, P.pot), 0, 0.18, 0)
    put(plant, cyl(0.29, 0.29, 0.04, P.woodDark), 0, 0.37, 0)
    for (const [x, y, z, r] of [
      [0, 0.7, 0, 0.25],
      [0.13, 0.9, 0.08, 0.19],
      [-0.12, 0.92, -0.07, 0.17],
      [0.02, 1.08, 0.02, 0.15],
    ]) {
      const leaf = ball(r, r > 0.2 ? P.leaf : P.leafDark)
      leaf.scale.y = 1.15
      put(plant, leaf, x, y, z)
    }
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.62),
      new THREE.MeshStandardMaterial({ color: 0xdff3ff, roughness: 0.08, transparent: true, opacity: 0.22 }),
    )
    put(plant, dome, 0, 0.78, 0)
    put(scene, plant, -2.5, 0, 2.6)

    /* outside: a ringed planet over the left wall and a moon over the right */
    const bands = picture(128, 64)
    for (const [i, color] of ['#ffb3a7', '#ffc9b3', '#ff9f9a', '#ffd6c2', '#ffb3a7', '#f58f93'].entries()) {
      bands.ctx.fillStyle = color
      bands.ctx.fillRect(0, i * 11, 128, 11)
    }
    bands.texture.needsUpdate = true
    const planet = new THREE.Group()
    planet.add(new THREE.Mesh(new THREE.SphereGeometry(0.95, 40, 28), new THREE.MeshStandardMaterial({ map: bands.texture, roughness: 0.9 })))
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.25, 1.75, 64),
      new THREE.MeshBasicMaterial({ color: 0xd6c9ff, side: THREE.DoubleSide, transparent: true, opacity: 0.8, toneMapped: false }),
    )
    ring.rotation.x = Math.PI / 2
    planet.add(ring)
    planet.rotation.set(0.5, 0, 0.35)
    put(scene, planet, -6.7, 1.6, -0.2)
    const moon = new THREE.Mesh(new THREE.SphereGeometry(0.36, 28, 20), new THREE.MeshStandardMaterial({ color: 0xfff1c2, roughness: 0.95 }))
    put(scene, moon, 0.3, 2.2, -7.2)
    updaters.push((time) => {
      planet.rotation.y = time * 0.05
      planet.position.y = 1.6 + Math.sin(time * 0.4) * 0.08
      moon.position.y = 2.2 + Math.sin(time * 0.5 + 2) * 0.06
    })
  }

  /* ── TV: skims a long video and keeps a few frames ───── */
  {
    const g = object('tv', 0.95, 0, -2.58, 1.95)
    put(g, box(1.8, 0.46, 0.56, P.wood, 0.07), 0, 0.37, 0)
    for (const x of [-0.72, 0.72]) for (const z of [-0.18, 0.18]) put(g, cyl(0.04, 0.03, 0.16, P.woodDark, 12), x, 0.08, z)
    for (const x of [-0.44, 0.44]) {
      put(g, box(0.78, 0.3, 0.03, 0xcbd3f1, 0.03), x, 0.37, 0.28)
      put(g, ball(0.03, P.white), x, 0.37, 0.31)
    }
    put(g, box(0.5, 0.05, 0.3, P.screen, 0.02), 0, 0.63, 0)
    put(g, box(0.1, 0.14, 0.08, P.screen, 0.02), 0, 0.7, 0)
    put(g, box(1.42, 0.86, 0.1, P.screen, 0.06), 0, 1.2, 0)
    const pic = picture(320, 190)
    put(g, pane(pic, 1.28, 0.73), 0, 1.2, 0.053)

    const frame = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number) => {
      ctx.fillStyle = '#c8e8fa'
      ctx.fillRect(x, y, w, h)
      ctx.fillStyle = '#fbd774'
      ctx.beginPath()
      ctx.arc(x + w * (0.15 + 0.7 * k), y + h * (0.62 - 0.4 * Math.sin(Math.PI * k)), h * 0.13, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#8fd0a0'
      ctx.beginPath()
      ctx.ellipse(x + w * 0.3, y + h * 1.05, w * 0.5, h * 0.42, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#6fbd88'
      ctx.beginPath()
      ctx.ellipse(x + w * 0.82, y + h * 1.08, w * 0.42, h * 0.36, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    const KEYS = [2, 7, 11]
    let last = -1
    updaters.push((time) => {
      if (time - last < 0.07) return
      last = time
      const { ctx, w, h } = pic
      const u = since('tv', time)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, w, h)
      ctx.clip()
      if (u > 6) {
        frame(ctx, 0, 0, w, h, (time * 0.05) % 1)
        ctx.fillStyle = 'rgba(40,48,66,0.35)'
        ctx.fillRect(14, h - 16, w - 28, 4)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(14, h - 16, (w - 28) * ((time * 0.05) % 1), 4)
      } else {
        /* a wall of frames is scanned, then only the key frames stay lit */
        ctx.fillStyle = '#2b3142'
        ctx.fillRect(0, 0, w, h)
        const scan = Math.min(1, u / 2.2)
        for (let i = 0; i < 15; i++) {
          const x = 12 + (i % 5) * 60.5
          const y = 12 + Math.floor(i / 5) * 56
          ctx.save()
          round(ctx, x, y, 54, 46, 5)
          ctx.clip()
          frame(ctx, x, y, 54, 46, i / 14)
          ctx.restore()
          const key = KEYS.includes(i)
          if (i / 15 > scan || (scan >= 1 && !key)) {
            ctx.fillStyle = `rgba(43,49,66,${scan >= 1 ? 0.72 : 0.5})`
            ctx.fillRect(x - 1, y - 1, 56, 48)
          }
          if (scan >= 1 && key) {
            ctx.strokeStyle = '#fbd774'
            ctx.lineWidth = 4
            round(ctx, x, y, 54, 46, 5)
            ctx.stroke()
          }
        }
        if (scan < 1) {
          ctx.fillStyle = '#fbd774'
          ctx.fillRect(12 + ((scan * 15) % 5) * 60.5, 10 + Math.floor(scan * 3) * 56, 3, 50)
        }
      }
      ctx.restore()
      pic.texture.needsUpdate = true
    })
  }

  /* ── computer: an agent drives a browser ─────────────── */
  {
    const g = object('computer', -2.52, 0, -1.72, 2.0)
    put(g, box(0.86, 0.08, 1.9, P.wood, 0.04), 0, 0.78, 0)
    put(g, box(0.74, 0.7, 0.5, P.white, 0.05), -0.02, 0.38, -0.66)
    put(g, box(0.03, 0.2, 0.3, 0xcbd3f1, 0.01), 0.36, 0.5, -0.66)
    put(g, box(0.03, 0.2, 0.3, 0xcbd3f1, 0.01), 0.36, 0.24, -0.66)
    for (const x of [-0.34, 0.34]) put(g, box(0.07, 0.74, 0.07, P.woodDark, 0.02), x, 0.37, 0.86)
    put(g, cyl(0.16, 0.18, 0.03, P.white), -0.16, 0.835, 0.05)
    put(g, box(0.06, 0.2, 0.08, P.white, 0.02), -0.16, 0.93, 0.05)
    put(g, box(0.08, 0.66, 1.04, P.white, 0.05), -0.16, 1.32, 0.05)
    const pic = picture(320, 200)
    const face = pane(pic, 0.94, 0.56)
    face.rotation.y = Math.PI / 2
    put(g, face, -0.117, 1.32, 0.05)
    put(g, box(0.2, 0.03, 0.56, 0xe8eef2, 0.012), 0.16, 0.835, 0.05)
    put(g, box(0.07, 0.035, 0.11, 0xe8eef2, 0.015), 0.16, 0.838, 0.5)
    put(g, cyl(0.07, 0.06, 0.13, P.sun, 20), 0.12, 0.885, -0.5)
    /* chair */
    put(g, box(0.52, 0.1, 0.52, P.mint, 0.05), 0.82, 0.5, 0.05)
    put(g, box(0.09, 0.62, 0.52, P.mint, 0.045), 1.06, 0.84, 0.05)
    put(g, cyl(0.04, 0.04, 0.42, P.ink, 12), 0.82, 0.25, 0.05)
    put(g, cyl(0.24, 0.26, 0.05, P.ink, 20), 0.82, 0.04, 0.05)

    const cursor = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
      ctx.fillStyle = '#1f2533'
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x, y + 22)
      ctx.lineTo(x + 6, y + 16)
      ctx.lineTo(x + 11, y + 26)
      ctx.lineTo(x + 15, y + 24)
      ctx.lineTo(x + 10, y + 15)
      ctx.lineTo(x + 18, y + 15)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
    let drawn = ''
    updaters.push((time) => {
      const u = since('computer', time)
      const idle = u > 6.5
      const key = idle ? 'idle' : String(Math.floor(u * 30))
      if (key === drawn) return
      drawn = key
      const { ctx, w, h } = pic
      const typed = 'desk lamp'.slice(0, idle ? 0 : Math.max(0, Math.floor((u - 1.2) * 8)))
      const done = !idle && u > 4
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#e9eef5'
      ctx.fillRect(0, 0, w, 30)
      for (const [i, color] of ['#f29a8b', '#f6d27a', '#8fd0a0'].entries()) {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.arc(16 + i * 16, 15, 5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = '#ffffff'
      round(ctx, 74, 7, 226, 16, 8)
      ctx.fill()
      ctx.strokeStyle = typed ? '#3b82d9' : '#cfd8e3'
      ctx.lineWidth = 2.5
      round(ctx, 20, 44, 210, 28, 14)
      ctx.stroke()
      ctx.fillStyle = '#3b82d9'
      round(ctx, 240, 44, 60, 28, 14)
      ctx.fill()
      ctx.fillStyle = '#1f2533'
      ctx.font = '600 15px system-ui, sans-serif'
      ctx.fillText(typed, 34, 63)
      for (let i = 0; i < 3; i++) {
        const x = 20 + i * 96
        ctx.fillStyle = '#f3f6fa'
        round(ctx, x, 88, 86, 98, 9)
        ctx.fill()
        ctx.fillStyle = ['#fbd774', '#a6dcc5', '#cdbdf2'][i]
        round(ctx, x + 10, 98, 66, 44, 7)
        ctx.fill()
        ctx.fillStyle = '#d5dde8'
        ctx.fillRect(x + 10, 152, 52, 6)
        ctx.fillStyle = i === 0 && done ? '#22a07f' : '#3b82d9'
        round(ctx, x + 10, 165, 66, 14, 7)
        ctx.fill()
      }
      if (done) {
        ctx.fillStyle = '#ffffff'
        ctx.font = '700 11px system-ui, sans-serif'
        ctx.fillText('✓ added', 40, 176)
      }
      /* the pointer: to the search box, then to the first result's button */
      const a = ease((u - 0.2) / 0.9)
      const b = ease((u - 2.6) / 0.9)
      const x = idle ? 250 : lerp(lerp(250, 150, a), 62, b)
      const y = idle ? 120 : lerp(lerp(120, 56, a), 168, b)
      if (!idle && u > 3.5 && u < 4) {
        ctx.strokeStyle = 'rgba(59,130,217,0.6)'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(x + 2, y + 2, (u - 3.5) * 44, 0, Math.PI * 2)
        ctx.stroke()
      }
      cursor(ctx, x, y)
      pic.texture.needsUpdate = true
    })
  }

  /* ── pin board over a bookshelf: clues tied into an answer ── */
  {
    const g = object('board', -1.05, 0, -2.97, 2.72)
    put(g, box(1.36, 0.94, 0.07, P.woodDark, 0.04), 0, 2.0, 0)
    const pic = picture(300, 200)
    put(g, pane(pic, 1.22, 0.8, false), 0, 2.0, 0.038)
    const PINS = [
      [62, 58],
      [226, 50],
      [178, 142],
      [70, 150],
    ]
    const TINTS = ['#a9d6f2', '#fbd774', '#cdbdf2', '#a6dcc5']
    let drawn = ''
    updaters.push((time) => {
      const u = since('board', time)
      const progress = u > 50 ? 0 : Math.min(1, u / 2.6)
      const key = progress.toFixed(2)
      if (key === drawn) return
      drawn = key
      const { ctx, w, h } = pic
      ctx.fillStyle = '#dfb987'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = 'rgba(150,104,60,0.18)'
      for (let i = 0; i < 90; i++) ctx.fillRect((i * 73) % w, (i * 151) % h, 3, 3)
      PINS.forEach(([x, y], i) => {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(((i % 2 ? 1 : -1) * 4 * Math.PI) / 180)
        ctx.fillStyle = '#fffdf8'
        ctx.fillRect(-30, -8, 60, 58)
        ctx.fillStyle = TINTS[i]
        ctx.fillRect(-24, -2, 48, 36)
        ctx.restore()
      })
      /* the string runs pin to pin as the animation plays */
      ctx.strokeStyle = '#e2584c'
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      const legs = PINS.length - 1
      for (let i = 0; i < legs; i++) {
        const part = Math.max(0, Math.min(1, progress * legs - i))
        if (part <= 0) break
        const [x0, y0] = PINS[i]
        const [x1, y1] = PINS[i + 1]
        ctx.beginPath()
        ctx.moveTo(x0, y0 - 8)
        ctx.lineTo(lerp(x0, x1, part), lerp(y0 - 8, y1 - 8, part))
        ctx.stroke()
      }
      for (const [x, y] of PINS) {
        ctx.fillStyle = '#e2584c'
        ctx.beginPath()
        ctx.arc(x, y - 8, 5.5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = '#fbe68a'
      ctx.fillRect(244, 128, 44, 44)
      ctx.fillStyle = '#4a5270'
      ctx.font = '700 30px system-ui, sans-serif'
      ctx.fillText(progress >= 1 ? '!' : '?', progress >= 1 ? 261 : 257, 161)
      pic.texture.needsUpdate = true
    })

    /* the bookshelf below it is furniture, not part of the object */
    const shelf = new THREE.Group()
    put(shelf, box(1.4, 0.92, 0.42, P.white, 0.05), 0, 0.46, 0)
    put(shelf, box(1.26, 0.34, 0.03, 0xe6eafa, 0.01), 0, 0.66, 0.2)
    put(shelf, box(1.26, 0.34, 0.03, 0xe6eafa, 0.01), 0, 0.25, 0.2)
    const spines = [P.coral, P.sky, P.sun, P.mint, P.lilac, P.coral, P.leaf, P.sky, P.sun]
    spines.forEach((color, i) => {
      put(shelf, box(0.09, 0.26 + (i % 3) * 0.02, 0.16, color, 0.015), -0.52 + i * 0.105, 0.64, 0.24)
      if (i < 6) put(shelf, box(0.09, 0.24 + (i % 2) * 0.03, 0.16, spines[(i + 4) % 9], 0.015), -0.1 + i * 0.105, 0.23, 0.24)
    })
    put(shelf, cyl(0.075, 0.075, 0.26, P.white, 20), 0.48, 1.09, 0.02)
    put(shelf, solid(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.14, 20), mat(P.coral))), 0.48, 1.29, 0.02)
    put(shelf, ball(0.03, P.sky), 0.48, 1.13, 0.09)
    for (const dx of [-0.09, 0.09]) put(shelf, box(0.05, 0.1, 0.03, P.coral, 0.01), 0.48 + dx, 0.99, 0.02)
    put(scene, shelf, -1.05, 0, -2.72)
  }

  /* ── snow globe: the room from where the camera never stood ── */
  const flakes: THREE.Mesh[] = []
  {
    const g = object('globe', -1.45, 0.92, -2.68, 0.86)
    g.userData.scale = 1.3
    put(g, cyl(0.17, 0.2, 0.1, P.coral), 0, 0.05, 0)
    put(g, cyl(0.19, 0.19, 0.03, P.white), 0, 0.1, 0)
    put(g, box(0.13, 0.1, 0.11, P.sun, 0.02), -0.02, 0.17, 0)
    const roof = solid(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.09, 4), mat(P.coral)))
    roof.rotation.y = Math.PI / 4
    put(g, roof, -0.02, 0.265, 0)
    put(g, solid(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.15, 12), mat(P.leaf))), 0.1, 0.2, 0.03)
    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(0.235, 32, 24),
      new THREE.MeshStandardMaterial({ color: 0xdff3ff, roughness: 0.08, transparent: true, opacity: 0.32 }),
    )
    put(g, glass, 0, 0.3, 0)
    for (let i = 0; i < 14; i++) {
      const flake = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }))
      flake.userData.seed = i * 1.7
      flakes.push(put(g, flake, 0, 0.3, 0))
    }
    updaters.push((time) => {
      const stir = Math.max(0.15, 1 - since('globe', time) / 5)
      for (const flake of flakes) {
        const s = flake.userData.seed as number
        const fall = (time * (0.05 + 0.1 * stir) + s * 0.37) % 1
        const r = 0.16 * Math.sqrt(1 - Math.pow(fall * 2 - 1, 2) * 0.6)
        flake.position.set(Math.cos(s * 2.4 + time * stir) * r * 0.8, 0.46 - fall * 0.3, Math.sin(s * 2.4 + time * stir) * r * 0.8)
      }
    })
  }

  /* ── calendar: a week of memory ──────────────────────── */
  {
    const g = object('calendar', -2.98, 0, -0.2, 2.56)
    put(g, box(0.05, 0.66, 0.54, P.white, 0.02), 0, 2.0, 0)
    put(g, cyl(0.02, 0.02, 0.04, P.ink, 10), 0.03, 2.36, 0).rotation.z = Math.PI / 2
    const pic = picture(170, 210)
    const face = pane(pic, 0.5, 0.62, false)
    face.rotation.y = Math.PI / 2
    put(g, face, 0.028, 2.0, 0)
    const cell = (i: number) => [22 + (i % 4) * 42, 82 + Math.floor(i / 4) * 58] as const
    let drawn = ''
    updaters.push((time) => {
      const u = since('calendar', time)
      const day = u > 50 ? 2 : Math.min(6, Math.floor(u / 0.42))
      const linked = u < 50 && u > 3.2
      const key = `${day}-${linked}-${u > 50}`
      if (key === drawn) return
      drawn = key
      const { ctx, w, h } = pic
      ctx.fillStyle = '#fffdf8'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#ef8f80'
      ctx.fillRect(0, 0, w, 50)
      ctx.fillStyle = '#ffffff'
      ctx.font = '700 22px system-ui, sans-serif'
      ctx.fillText('WEEK', 51, 33)
      ctx.font = '600 15px system-ui, sans-serif'
      for (let i = 0; i < 7; i++) {
        const [x, y] = cell(i)
        ctx.fillStyle = '#f1ebe0'
        round(ctx, x - 16, y - 20, 32, 46, 6)
        ctx.fill()
        ctx.fillStyle = '#7a8296'
        ctx.fillText('MTWTFSS'[i], x - 5, y - 3)
        if (u < 50 && i <= day) {
          ctx.fillStyle = i === 1 || i === 5 ? '#8b5fd3' : '#cdbdf2'
          ctx.beginPath()
          ctx.arc(x, y + 14, 5.5, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      const [x, y] = cell(day)
      ctx.strokeStyle = '#8b5fd3'
      ctx.lineWidth = 3
      round(ctx, x - 16, y - 20, 32, 46, 6)
      ctx.stroke()
      if (linked) {
        /* recall: an earlier day is tied to a later one */
        const [x0, y0] = cell(1)
        const [x1, y1] = cell(5)
        ctx.beginPath()
        ctx.moveTo(x0, y0 + 14)
        ctx.quadraticCurveTo((x0 + x1) / 2 - 34, (y0 + y1) / 2 + 30, x1, y1 + 14)
        ctx.stroke()
      }
      pic.texture.needsUpdate = true
    })
  }

  /* ── record player: signals other than pixels ────────── */
  {
    const g = object('record', -2.6, 0, 1.3, 1.55)
    put(g, box(0.62, 0.62, 1.16, P.white, 0.06), 0, 0.45, 0)
    for (const z of [-0.44, 0.44]) for (const x of [-0.2, 0.2]) put(g, cyl(0.035, 0.028, 0.14, P.woodDark, 12), x, 0.07, z)
    for (const z of [-0.28, 0.28]) {
      put(g, box(0.03, 0.46, 0.5, 0xe6eafa, 0.012), 0.31, 0.45, z)
      put(g, ball(0.028, P.woodDark), 0.335, 0.45, z * 0.45)
    }
    put(g, box(0.5, 0.1, 0.62, P.mint, 0.04), 0, 0.81, 0.08)
    const disc = put(g, cyl(0.2, 0.2, 0.025, 0x343a4a, 40), 0, 0.875, 0.04)
    put(disc, cyl(0.075, 0.075, 0.03, P.coral, 24), 0, 0.002, 0)
    put(disc, box(0.02, 0.03, 0.09, P.white, 0.005), 0.11, 0.002, 0)
    const arm = new THREE.Group()
    put(arm, box(0.025, 0.025, 0.3, P.ink, 0.01), 0, 0, -0.15)
    put(arm, box(0.05, 0.04, 0.06, P.ink, 0.01), 0, -0.01, -0.3)
    put(g, arm, 0.19, 0.9, 0.33)
    put(g, cyl(0.03, 0.03, 0.05, P.ink, 12), 0.19, 0.885, 0.33)
    put(g, cyl(0.06, 0.08, 0.2, P.sun, 20), -0.08, 0.86, -0.42)
    const notes = [0, 1, 2].map((i) => {
      const note = new THREE.Group()
      const material = new THREE.MeshBasicMaterial({ color: [0x3b82d9, 0xf08a78, 0x8b5fd3][i], transparent: true })
      put(note, new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), material), 0, 0, 0).scale.set(1, 0.8, 1)
      put(note, new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.17, 0.018), material), 0.047, 0.09, 0)
      put(note, new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.018), material), 0.075, 0.165, 0)
      note.userData.material = material
      return put(g, note, 0, 1, 0)
    })
    updaters.push((time) => {
      const u = since('record', time)
      const on = u < 6
      disc.rotation.y = -time * (on ? 3.4 : 0.5)
      arm.rotation.y = lerp(0.5, 0.16, ease(on ? u / 0.6 : 1 - (u - 6) / 0.6))
      notes.forEach((note, i) => {
        const k = on ? (u * 0.45 + i / 3) % 1 : 1
        note.visible = k < 1
        note.position.set(0.1 + Math.sin(k * 5 + i * 2) * 0.12, 1.0 + k * 0.85, 0.05 + Math.cos(k * 4 + i) * 0.1)
        ;(note.userData.material as THREE.MeshBasicMaterial).opacity = Math.min(1, k * 6) * (1 - k)
        note.quaternion.copy(camera.quaternion)
      })
    })
  }

  /* ── chess on the coffee table: reasoning, move by move ── */
  {
    const g = object('chess', 0.45, 0, 0.55, 1.12)
    put(g, cyl(0.62, 0.62, 0.07, P.wood, 44), 0, 0.43, 0)
    put(g, cyl(0.1, 0.16, 0.4, P.woodDark, 20), 0, 0.2, 0)
    put(g, cyl(0.3, 0.32, 0.04, P.woodDark, 28), 0, 0.02, 0)
    put(g, box(0.62, 0.035, 0.62, P.woodDark, 0.015), 0, 0.48, 0)
    const grid = picture(120, 120)
    for (let i = 0; i < 36; i++) {
      grid.ctx.fillStyle = (i + Math.floor(i / 6)) % 2 ? '#a6dcc5' : '#fffaf1'
      grid.ctx.fillRect((i % 6) * 20, Math.floor(i / 6) * 20, 20, 20)
    }
    grid.texture.needsUpdate = true
    const top = pane(grid, 0.56, 0.56, false)
    top.rotation.x = -Math.PI / 2
    put(g, top, 0, 0.499, 0)
    const square = (c: number, r: number) => [(c - 2.5) * (0.56 / 6), (r - 2.5) * (0.56 / 6)] as const
    const piece = (color: number, c: number, r: number, tall = false) => {
      const p = new THREE.Group()
      put(p, cyl(0.03, 0.038, tall ? 0.09 : 0.06, color, 16), 0, tall ? 0.045 : 0.03, 0)
      put(p, ball(tall ? 0.034 : 0.028, color), 0, tall ? 0.11 : 0.075, 0)
      const [x, z] = square(c, r)
      return put(g, p, x, 0.5, z)
    }
    piece(P.white, 0, 5)
    piece(P.white, 3, 5, true)
    piece(P.white, 4, 4)
    piece(P.ink, 2, 0, true)
    piece(P.ink, 5, 1)
    const mover = piece(P.white, 1, 4)
    const reply = piece(P.ink, 3, 1)
    const hop = (p: THREE.Group, from: readonly [number, number], to: readonly [number, number], v: number) => {
      const k = ease(v)
      p.position.set(lerp(from[0], to[0], k), 0.5 + Math.sin(Math.PI * k) * 0.16, lerp(from[1], to[1], k))
    }
    updaters.push((time) => {
      const u = since('chess', time)
      const back = ease((u - 5) / 0.8)
      hop(mover, square(1, 4), square(1, 2), u > 50 ? 0 : Math.min(1, u / 0.7) - back)
      hop(reply, square(3, 1), square(3, 3), u > 50 ? 0 : Math.min(1, Math.max(0, (u - 1.2) / 0.7)) - back)
    })
  }

  /* ── easel: a scene edited by instruction ────────────── */
  {
    const g = object('easel', 2.3, 0, -2.25, 1.95)
    g.rotation.y = 0.5
    for (const x of [-0.32, 0.32]) {
      const leg = put(g, box(0.05, 1.7, 0.05, P.wood, 0.02), x, 0.83, 0.06)
      leg.rotation.set(-0.16, 0, x > 0 ? -0.1 : 0.1)
    }
    put(g, box(0.05, 1.6, 0.05, P.wood, 0.02), 0, 0.78, -0.3).rotation.x = 0.36
    put(g, box(0.86, 0.05, 0.1, P.woodDark, 0.02), 0, 0.72, 0.14)
    const board = new THREE.Group()
    put(board, box(0.86, 0.66, 0.045, P.white, 0.02), 0, 0, 0)
    const pic = picture(240, 180)
    put(board, pane(pic, 0.78, 0.585, false), 0, 0, 0.024)
    board.rotation.x = -0.16
    put(g, board, 0, 1.1, 0.05)

    const paint = (ctx: CanvasRenderingContext2D, v: number) => {
      const night = v === 3
      const sky = ctx.createLinearGradient(0, 0, 0, 130)
      sky.addColorStop(0, night ? '#39406b' : v === 2 ? '#f6a58a' : '#aedcf7')
      sky.addColorStop(1, night ? '#6c6aa6' : v === 2 ? '#fbdc9c' : '#e3f4fd')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, 240, 180)
      ctx.fillStyle = night ? '#fdf6d8' : v === 2 ? '#f47f5c' : '#fbd774'
      ctx.beginPath()
      ctx.arc(night ? 186 : 176, night ? 40 : v === 2 ? 96 : 46, 20, 0, Math.PI * 2)
      ctx.fill()
      if (night) {
        ctx.fillStyle = '#fdf6d8'
        for (const [x, y] of [[36, 30], [84, 54], [122, 22], [60, 82], [212, 86]]) ctx.fillRect(x, y, 3, 3)
      }
      ctx.fillStyle = night ? '#4f9a78' : '#8fd0a0'
      ctx.beginPath()
      ctx.ellipse(70, 190, 150, 78, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = night ? '#3f8767' : '#6fbd88'
      ctx.beginPath()
      ctx.ellipse(210, 196, 120, 62, 0, 0, Math.PI * 2)
      ctx.fill()
      if (v >= 1) {
        ctx.fillStyle = '#a8794f'
        ctx.fillRect(74, 96, 9, 34)
        ctx.fillStyle = night ? '#3f8767' : '#5fae76'
        ctx.beginPath()
        ctx.arc(78, 84, 25, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    let version = 0
    let drawn = ''
    let lastPlay = playedAt.easel
    updaters.push((time) => {
      if (playedAt.easel !== lastPlay) {
        lastPlay = playedAt.easel
        version = (version + 1) % 4
      }
      const wipe = Math.min(1, since('easel', time) / 0.9)
      const key = `${version}-${wipe.toFixed(2)}`
      if (key === drawn) return
      drawn = key
      const { ctx } = pic
      paint(ctx, (version + 3) % 4)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, 240 * wipe, 180)
      ctx.clip()
      paint(ctx, version)
      ctx.restore()
      if (wipe < 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.9)'
        ctx.fillRect(240 * wipe - 3, 0, 5, 180)
      }
      pic.texture.needsUpdate = true
    })
  }

  /* ── robot: plans a lap around the rug and drives it ─── */
  const LOOP = { x: 0.45, z: 0.55, rx: 2.05, rz: 2.0 }
  const onLoop = (a: number) => new THREE.Vector3(LOOP.x + Math.cos(a) * LOOP.rx, 0, LOOP.z + Math.sin(a) * LOOP.rz)
  {
    const g = object('robot', 0, 0, 0, 0.62)
    put(g, cyl(0.27, 0.29, 0.11, P.white, 40), 0, 0.085, 0)
    put(g, cyl(0.2, 0.2, 0.03, P.mint, 32), 0, 0.15, 0)
    put(g, cyl(0.06, 0.06, 0.04, P.ink, 20), 0, 0.165, 0)
    for (const z of [-0.08, 0.08]) put(g, ball(0.032, P.ink), 0.24, 0.1, z)
    const dots = Array.from({ length: 30 }, (_, i) => {
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 14), new THREE.MeshBasicMaterial({ color: options.colors.robot }))
      dot.position.copy(onLoop(((i + 0.5) / 30) * Math.PI * 2))
      dot.position.y = 0.012
      scene.add(dot)
      return dot
    })
    updaters.push((time) => {
      const u = since('robot', time)
      const lap = u > 50 ? 0 : ease(u / 7)
      const a = lap * Math.PI * 2
      const here = onLoop(a)
      g.userData.home.set(here.x, 0, here.z)
      g.rotation.y = -a - Math.PI / 2
      dots.forEach((dot, i) => {
        dot.visible = lap > 0 && lap < 1 && (i + 0.5) / 30 > lap
      })
    })
  }

  /* ── camera on a tripod: follows a rolling ball ──────── */
  {
    const g = object('camera', 2.6, 0, -0.9, 1.7)
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5
      const leg = put(g, cyl(0.022, 0.028, 1.12, P.ink, 10), Math.cos(a) * 0.2, 0.53, Math.sin(a) * 0.2)
      leg.rotation.set(-Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36)
    }
    put(g, cyl(0.05, 0.05, 0.1, P.ink, 14), 0, 1.07, 0)
    const head = new THREE.Group()
    put(head, box(0.3, 0.24, 0.4, 0x5a6282, 0.05), 0, 0.14, 0)
    const lens = put(head, cyl(0.1, 0.11, 0.14, P.screen, 24), 0, 0.14, 0.25)
    lens.rotation.x = Math.PI / 2
    const ring = put(head, cyl(0.075, 0.075, 0.02, P.sky, 24), 0, 0.14, 0.325)
    ring.rotation.x = Math.PI / 2
    put(head, box(0.1, 0.06, 0.12, P.coral, 0.02), 0.06, 0.29, -0.08)
    put(g, head, 0, 1.12, 0)

    const toy = ball(0.15, P.coral)
    const REST = new THREE.Vector3(1.5, 0.19, 1.6)
    const FAR = new THREE.Vector3(-0.4, 0.19, 1.75)
    put(scene, toy, REST.x, REST.y, REST.z)
    put(toy, cyl(0.151, 0.151, 0.05, P.white, 24), 0, 0, 0)

    /* the box the camera draws around what it is following */
    const finder = new THREE.Group()
    const edge = new THREE.MeshBasicMaterial({ color: options.colors.camera, toneMapped: false })
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        put(finder, new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.01), edge), sx * 0.2, sy * 0.27, 0)
        put(finder, new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.01), edge), sx * 0.27, sy * 0.2, 0)
      }
    }
    scene.add(finder)
    const look = new THREE.Vector3()
    updaters.push((time) => {
      const u = since('camera', time)
      const on = u < 5.2
      const k = on ? Math.sin(Math.min(1, u / 4.6) * Math.PI) : 0
      toy.position.lerpVectors(REST, FAR, ease(k))
      ballAt.copy(toy.position)
      toy.rotation.z = k * 9
      finder.visible = on
      finder.position.copy(toy.position)
      finder.quaternion.copy(camera.quaternion)
      finder.scale.setScalar(1 + Math.sin(time * 6) * 0.04)
      look.copy(toy.position).sub(g.position)
      head.rotation.y = Math.atan2(look.x, look.z)
    })
  }

  /* ── the residents: a black-haired boy in a flight suit, and a black Shiba ── */
  const TABLE = new THREE.Vector3(0.45, 0, 0.55)
  /** Where Shoubin stands to use each object. */
  const SPOTS: Record<RoomObjectId, [number, number]> = {
    tv: [0.95, -1.6],
    computer: [-1.45, -0.8],
    board: [-0.6, -1.8],
    globe: [-1.05, -1.85],
    calendar: [-2.1, -0.15],
    record: [-1.8, 1.3],
    chess: [1.39, 0.89],
    easel: [1.75, -1.45],
    robot: [0.9, 1.5],
    camera: [1.95, -0.25],
  }
  const me = {
    pos: new THREE.Vector3(1.35, 0, -0.45),
    yaw: Math.PI / 4,
    path: [] as THREE.Vector3[],
    goal: null as RoomObjectId | null,
    arrivedAt: -100,
    thinkAt: Infinity,
  }
  const dog = { pos: new THREE.Vector3(1.95, 0, -0.1), yaw: 2.4, moving: false }
  /** Where Shoubin has walked, oldest first; Piepie follows it so he never cuts through the table. */
  const trail: THREE.Vector3[] = []
  let thinking: RoomPickId | null = null
  let delta = 0

  /** A way from `from` to `to`: straight if that misses the table, round it otherwise. */
  const route = (from: THREE.Vector3, to: THREE.Vector3) => {
    const seg = new THREE.Line3(from, to)
    const near = seg.closestPointToPoint(TABLE, true, new THREE.Vector3())
    if (near.distanceTo(TABLE) > 1.0) return [to.clone()]
    const a0 = Math.atan2(from.z - TABLE.z, from.x - TABLE.x)
    let turn = Math.atan2(to.z - TABLE.z, to.x - TABLE.x) - a0
    turn = Math.atan2(Math.sin(turn), Math.cos(turn))
    const steps = Math.max(1, Math.ceil(Math.abs(turn) / 0.3))
    const points: THREE.Vector3[] = []
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (turn * i) / steps
      points.push(new THREE.Vector3(TABLE.x + Math.cos(a) * 1.15, 0, TABLE.z + Math.sin(a) * 1.15))
    }
    points.push(to.clone())
    return points
  }
  /** Turn an angle towards another; `speed` is per second, so the pace does not depend on the frame rate. */
  const turnTo = (from: number, to: number, speed: number) =>
    from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * (1 - Math.exp(-speed * delta))

  {
    const SKIN = 0xffe1c8
    const HAIR = 0x24252c
    const SUIT = 0xf6f8ff
    const TRIM = 0x7bafd4
    const g = object('me', me.pos.x, 0, me.pos.z, 1.62)
    g.userData.scale = 1.12
    for (const x of [-0.09, 0.09]) {
      put(g, cyl(0.07, 0.065, 0.16, SUIT, 16), x, 0.14, 0)
      const boot = ball(0.088, TRIM)
      boot.scale.set(1, 0.62, 1.35)
      put(g, boot, x, 0.05, 0.035)
    }
    put(g, cyl(0.15, 0.215, 0.3, SUIT, 28), 0, 0.36, 0)
    put(g, cyl(0.218, 0.218, 0.045, TRIM, 28), 0, 0.225, 0)
    const shoulders = ball(0.152, SUIT)
    shoulders.scale.y = 0.5
    put(g, shoulders, 0, 0.505, 0)
    put(g, solid(new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.035, 10, 28), mat(TRIM))), 0, 0.53, 0).rotation.x = Math.PI / 2
    put(g, box(0.17, 0.1, 0.03, TRIM, 0.02), 0, 0.37, 0.165)
    put(g, ball(0.02, P.coral), -0.04, 0.37, 0.185)
    put(g, ball(0.02, P.sun), 0.04, 0.37, 0.185)
    put(g, box(0.24, 0.26, 0.12, P.trim, 0.05), 0, 0.4, -0.2)
    const arm = (side: number) => {
      const a = new THREE.Group()
      put(a, cyl(0.052, 0.05, 0.17, SUIT, 14), 0, -0.085, 0)
      put(a, cyl(0.055, 0.055, 0.035, TRIM, 14), 0, -0.15, 0)
      put(a, ball(0.06, SKIN), 0, -0.19, 0)
      return put(g, a, side * 0.15, 0.48, 0)
    }
    const left = arm(-1)
    const right = arm(1)

    const head = put(g, new THREE.Group(), 0, 0.83, 0)
    const face = ball(0.33, SKIN)
    face.scale.set(1.04, 0.94, 0.98)
    head.add(face)
    for (const x of [-0.325, 0.325]) put(head, ball(0.06, SKIN), x, -0.03, 0)
    /* hair: a shell set back and up so the face shows through at the front, then a swept fringe */
    const hairMat = new THREE.MeshStandardMaterial({ color: HAIR, roughness: 0.55 })
    const lock = (r: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, tilt = 0) => {
      const m = solid(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), hairMat))
      m.scale.set(sx, sy, sz)
      m.rotation.z = tilt
      return put(head, m, x, y, z)
    }
    lock(0.345, 1.05, 1, 1, 0, 0.045, -0.055)
    lock(0.13, 1.25, 0.55, 0.5, -0.13, 0.17, 0.23, 0.25)
    lock(0.14, 1.3, 0.6, 0.5, 0.06, 0.19, 0.25, -0.15)
    lock(0.1, 1.1, 0.6, 0.5, 0.22, 0.13, 0.19, -0.5)
    lock(0.09, 0.6, 1.3, 0.9, -0.3, 0.02, 0.1)
    lock(0.09, 0.6, 1.3, 0.9, 0.3, 0.02, 0.1)
    lock(0.06, 0.6, 1.3, 0.6, 0.03, 0.39, -0.04, -0.4)

    const dark = new THREE.MeshBasicMaterial({ color: 0x26262e })
    const eyes = [-0.115, 0.115].map((x) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), dark)
      eye.scale.set(0.85, 1.25, 0.45)
      put(head, eye, x, -0.045, 0.305)
      put(head, new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })), x + 0.014, -0.022, 0.325)
      const blush = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xf9a99f, transparent: true, opacity: 0.75 }),
      )
      blush.scale.set(1, 0.6, 0.3)
      put(head, blush, x * 1.75, -0.12, 0.238)
      return eye
    })
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.009, 8, 18, Math.PI), new THREE.MeshBasicMaterial({ color: 0xa4614f }))
    smile.rotation.z = Math.PI
    put(head, smile, 0, -0.125, 0.3)

    const step = new THREE.Vector3()
    updaters.push((time) => {
      /* walk along the path; on arrival set the object going, then think */
      let face: THREE.Vector3 | null = null
      const walking = me.path.length > 0
      if (walking) {
        const next = me.path[0]
        step.copy(next).sub(me.pos)
        const far = step.length()
        const reach = 2.4 * delta
        if (far <= reach) {
          me.pos.copy(next)
          me.path.shift()
          if (!me.path.length && me.goal) {
            me.arrivedAt = time
            me.thinkAt = time + 0.9
            play(me.goal)
          }
        } else me.pos.addScaledVector(step, reach / far)
        if (far > 1e-3) me.yaw = turnTo(me.yaw, Math.atan2(step.x, step.z), 16)
        if (!trail.length || trail[trail.length - 1].distanceTo(me.pos) > 0.08) trail.push(me.pos.clone())
      } else if (thinking === 'dog') face = dog.pos
      else if (me.goal && !thinking) face = groups[me.goal].userData.home as THREE.Vector3
      if (face) me.yaw = turnTo(me.yaw, Math.atan2(face.x - me.pos.x, face.z - me.pos.z), 12)
      else if (!walking) me.yaw = turnTo(me.yaw, Math.PI / 4, 7)

      if (time >= me.thinkAt) {
        me.thinkAt = Infinity
        thinking = me.goal
        options.onThink(me.goal)
      }

      const stride = walking ? Math.sin(time * 13) : 0
      ;(g.userData.home as THREE.Vector3).set(me.pos.x, walking ? Math.abs(stride) * 0.045 : 0, me.pos.z)
      g.rotation.y = me.yaw
      const hello = since('me', time)
      const wave = hello < 2.6 ? Math.sin(Math.min(1, hello / 2.6) * Math.PI) : 0
      const touch = Math.sin(Math.max(0, Math.min(1, (time - me.arrivedAt) / 0.8)) * Math.PI)
      const ponder = thinking && thinking !== 'me' && thinking !== 'dog' ? 1 : 0
      right.rotation.set(-stride * 0.7 - touch * 1.5, 0, 0.5 + wave * 1.9 + Math.sin(hello * 11) * 0.3 * wave)
      left.rotation.set(stride * 0.7 - ponder * 2.25, 0, -0.5 + ponder * 0.75)
      head.rotation.set(-0.12 - ponder * 0.1, Math.sin(time * 0.7) * 0.06, Math.sin(time * 1.3) * 0.03 + wave * 0.1 + ponder * 0.1)
      head.position.y = 0.83 + Math.sin(time * 2) * 0.006
      const blink = time % 3.6 < 0.13 ? 0.12 : 1.25
      for (const eye of eyes) eye.scale.y = blink
    })
  }
  {
    const FUR = 0x2a2b31
    const CREAM = 0xf6e6cf
    const TAN = 0xd99a5b
    const g = object('dog', dog.pos.x, 0, dog.pos.z, 1.05)
    g.userData.scale = 1.22
    const legs = [0.17, -0.17].flatMap((x) =>
      [0.09, -0.09].map((z) => {
        const leg = new THREE.Group()
        put(leg, cyl(0.045, 0.04, 0.2, FUR, 12), 0, -0.1, 0)
        put(leg, cyl(0.046, 0.05, 0.09, CREAM, 12), 0, -0.22, 0)
        return put(g, leg, x, 0.27, z)
      }),
    )
    const body = solid(new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.3, 8, 20), mat(FUR)))
    body.rotation.z = Math.PI / 2
    put(g, body, 0, 0.36, 0)
    const chest = ball(0.12, CREAM)
    chest.scale.set(0.8, 1, 0.95)
    put(g, chest, 0.21, 0.32, 0)
    put(g, solid(new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 8, 24), mat(P.coral))), 0.22, 0.47, 0).rotation.set(0, Math.PI / 2, 0.5)
    put(g, ball(0.035, P.sun), 0.31, 0.39, 0)
    const head = put(g, new THREE.Group(), 0.3, 0.58, 0)
    head.scale.setScalar(1.14)
    head.add(ball(0.165, FUR))
    const muzzle = ball(0.085, CREAM)
    muzzle.scale.set(1.15, 0.8, 1)
    put(head, muzzle, 0.13, -0.045, 0)
    put(head, ball(0.028, 0x17171b), 0.225, -0.02, 0)
    const tongue = put(head, box(0.05, 0.012, 0.04, 0xf08a8a, 0.006), 0.19, -0.105, 0)
    for (const z of [-0.085, 0.085]) {
      const cheek = ball(0.075, CREAM)
      cheek.scale.set(0.7, 0.75, 0.55)
      put(head, cheek, 0.07, -0.05, z)
      put(head, ball(0.024, TAN), 0.125, 0.075, z * 0.72)
      put(head, new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), new THREE.MeshBasicMaterial({ color: 0x6b4a36 })), 0.148, 0.02, z * 0.78)
      const ear = solid(new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.14, 4), mat(FUR)))
      ear.rotation.y = Math.PI / 4
      put(head, ear, -0.03, 0.175, z * 0.95)
      const inner = solid(new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.085, 4), mat(CREAM)))
      inner.rotation.y = Math.PI / 4
      put(head, inner, -0.003, 0.165, z * 0.95)
    }
    /* the tail curls up and forward over the back */
    const tail = put(g, new THREE.Group(), -0.25, 0.46, 0)
    put(tail, solid(new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.046, 10, 22, Math.PI * 1.45), mat(FUR))), 0, 0.09, 0)
    put(tail, ball(0.05, CREAM), 0.085, 0.09, 0)

    const local = new THREE.Vector3()
    const step = new THREE.Vector3()
    updaters.push((time) => {
      /* while Shoubin walks, follow the way he came; once he stops, sit beside him where the view is clear */
      if (me.path.length) {
        let left = trail.length ? dog.pos.distanceTo(trail[0]) + trail[trail.length - 1].distanceTo(me.pos) : dog.pos.distanceTo(me.pos)
        for (let i = 1; i < trail.length; i++) left += trail[i].distanceTo(trail[i - 1])
        dog.moving = left > 1.1 && trail.length > 0 && dog.pos.distanceTo(me.pos) > 0.9
        if (dog.moving) {
          step.copy(trail[0]).sub(dog.pos)
          const far = step.length()
          const reach = Math.min(left - 1.1, 2.7 * delta)
          if (far <= reach) {
            dog.pos.copy(trail[0])
            trail.shift()
          } else dog.pos.addScaledVector(step, reach / far)
          if (far > 1e-3) dog.yaw = turnTo(dog.yaw, Math.atan2(-step.z, step.x), 18)
        }
      } else {
        trail.length = 0
        dog.moving = false
        if (me.goal) {
          const mirror = me.goal === 'robot'
          step.set(me.pos.x + (mirror ? 0.67 : -0.46), 0, me.pos.z + (mirror ? -0.46 : 0.67)).sub(dog.pos)
          const far = step.length()
          dog.moving = far > 0.04
          if (dog.moving) {
            dog.pos.addScaledVector(step, Math.min(1, (2.4 * delta) / far))
            dog.yaw = turnTo(dog.yaw, Math.atan2(-step.z, step.x), 18)
          }
        }
        if (!dog.moving) dog.yaw = turnTo(dog.yaw, Math.atan2(-(me.pos.z - dog.pos.z), me.pos.x - dog.pos.x), 5)
      }
      const trot = dog.moving ? Math.sin(time * 18) : 0
      ;(g.userData.home as THREE.Vector3).set(dog.pos.x, Math.abs(trot) * 0.03, dog.pos.z)
      g.rotation.y = dog.yaw
      legs.forEach((leg, i) => {
        leg.rotation.z = trot * (i === 0 || i === 3 ? 0.6 : -0.6)
      })
      const happy = since('dog', time) < 3 || dog.moving
      tail.rotation.x = Math.sin(time * (happy ? 22 : 7)) * (happy ? 0.6 : 0.28)
      tongue.visible = happy
      /* the head turns to the ball while it rolls, to Shoubin otherwise */
      local.copy(since('camera', time) < 5.2 ? ballAt : me.pos)
      g.worldToLocal(local)
      const yaw = Math.max(-1, Math.min(1, Math.atan2(-local.z, local.x)))
      head.rotation.y = lerp(head.rotation.y, yaw, 0.12)
      head.rotation.x = Math.sin(time * 1.7) * 0.03
    })
  }

  /* ── markers: a bobbing dot over everything that can be clicked ── */
  const markers = {} as Partial<Record<RoomPickId, THREE.Group>>
  for (const id of Object.keys(options.colors) as RoomObjectId[]) {
    const marker = new THREE.Group()
    marker.add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), new THREE.MeshBasicMaterial({ color: options.colors[id], toneMapped: false })))
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, toneMapped: false, side: THREE.BackSide }),
    )
    marker.add(halo)
    scene.add(marker)
    markers[id] = marker
  }

  /* ── view, pointer, loop ─────────────────────────────── */
  const view = { ...HOME }
  const drift = { az: 0, el: 0 }
  let globeAt = -100
  let hovered: RoomPickId | null = null
  let visible = true
  let raf = 0
  const ids = Object.keys(groups) as RoomPickId[]
  const hoverLevel = {} as Record<RoomPickId, number>
  for (const id of ids) hoverLevel[id] = 0

  const resize = () => {
    const w = host.clientWidth
    const h = host.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    paintSky(w, h)
    const aspect = w / h
    const halfW = Math.max(4.9, 3.75 * aspect)
    camera.left = -halfW
    camera.right = halfW
    camera.top = halfW / aspect
    camera.bottom = -halfW / aspect
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  const seen = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting)
  })
  seen.observe(host)

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const pickAt = (event: PointerEvent): RoomPickId | null => {
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
    const hit = raycaster.intersectObjects([...Object.values(groups), ...Object.values(markers)], true)[0]
    if (!hit) return null
    for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
      if (o.userData.id) return o.userData.id as RoomPickId
      const marked = ids.find((id) => markers[id] === o)
      if (marked) return marked
    }
    return null
  }

  let down: { x: number; y: number; az: number; el: number } | null = null
  let dragged = false
  const onDown = (event: PointerEvent) => {
    down = { x: event.clientX, y: event.clientY, az: drift.az, el: drift.el }
    dragged = false
  }
  const onMove = (event: PointerEvent) => {
    if (down) {
      const dx = event.clientX - down.x
      const dy = event.clientY - down.y
      if (Math.hypot(dx, dy) > 6) dragged = true
      if (dragged) {
        drift.az = Math.max(-30, Math.min(30, down.az - dx * 0.18))
        drift.el = Math.max(-12, Math.min(18, down.el + dy * 0.12))
        return
      }
    }
    hovered = pickAt(event)
    host.style.cursor = hovered ? 'pointer' : 'grab'
  }
  const onUp = (event: PointerEvent) => {
    const wasDrag = dragged
    down = null
    dragged = false
    if (wasDrag) return
    const id = pickAt(event)
    if (id) go(id)
  }
  const onLeave = () => {
    hovered = null
    down = null
  }
  const canvas = renderer.domElement
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('pointercancel', onLeave)

  const now = () => performance.now() / 1000
  function play(id: RoomPickId) {
    playedAt[id] = now()
    if (id === 'globe') globeAt = now()
  }
  /** Something was chosen: the residents react on the spot; for an object, Shoubin sets off towards it. */
  function go(id: RoomPickId) {
    me.thinkAt = Infinity
    if (id === 'me' || id === 'dog') {
      me.path = []
      me.goal = null
      play(id)
      thinking = id
      options.onThink(id)
      return
    }
    thinking = null
    options.onThink(null)
    me.goal = id
    const [x, z] = SPOTS[id]
    me.path = route(me.pos, new THREE.Vector3(x, 0, z))
  }

  const world = new THREE.Vector3()
  let lastTime = now()
  const frame = () => {
    raf = requestAnimationFrame(frame)
    const time = now()
    delta = Math.min(0.1, time - lastTime)
    lastTime = time
    if (!visible) return
    for (const update of updaters) update(time)

    /* the globe swings the view up to a floor plan and back */
    const g = time - globeAt
    const plan = g > 6 ? 0 : ease(g / 1.3) - ease((g - 4) / 1.3)
    view.az = lerp(HOME.az + drift.az, PLAN.az, plan)
    view.el = lerp(HOME.el + drift.el, PLAN.el, plan)
    view.zoom = lerp(HOME.zoom, PLAN.zoom, plan)
    const az = THREE.MathUtils.degToRad(view.az)
    const el = THREE.MathUtils.degToRad(view.el)
    camera.position.set(
      target.x + 22 * Math.cos(el) * Math.sin(az),
      target.y * (1 - plan) + 22 * Math.sin(el),
      target.z + 22 * Math.cos(el) * Math.cos(az),
    )
    camera.lookAt(target.x, target.y * (1 - plan), target.z)
    camera.zoom = view.zoom
    camera.updateProjectionMatrix()

    for (const id of ids) {
      const group = groups[id]
      const home = group.userData.home as THREE.Vector3
      hoverLevel[id] = lerp(hoverLevel[id], hovered === id ? 1 : 0, 0.2)
      const bounce = Math.max(0, 1 - since(id, time) / 0.5)
      group.position.set(home.x, home.y + hoverLevel[id] * 0.05 + Math.sin(bounce * Math.PI) * 0.09, home.z)
      group.scale.setScalar(((group.userData.scale as number | undefined) ?? 1) * (1 + hoverLevel[id] * 0.035))
      const marker = markers[id]
      if (!marker) continue
      marker.visible = thinking !== id && me.goal !== id
      marker.position.copy(home).add(anchors[id])
      marker.position.y += Math.sin(time * 2.4 + home.x * 2) * 0.05
      marker.scale.setScalar(1 + hoverLevel[id] * 0.5)
    }

    const place = (el: HTMLElement, id: RoomPickId, lift: number, margin: number) => {
      world.copy(groups[id].userData.home as THREE.Vector3).add(anchors[id])
      world.y += lift
      world.project(camera)
      const x = (world.x * 0.5 + 0.5) * host.clientWidth
      el.style.left = `${Math.max(margin, Math.min(host.clientWidth - margin, x))}px`
      el.style.top = `${(-world.y * 0.5 + 0.5) * host.clientHeight}px`
    }
    if (hovered && hovered !== thinking) {
      tag.textContent = options.labels[hovered]
      place(tag, hovered, 0.2, 0)
      tag.classList.add('is-on')
    } else tag.classList.remove('is-on')
    /* the thought bubble sits beside whoever is thinking, away from the object so that stays in view;
       where there is no room beside (a narrow screen) it goes above or below instead */
    if (thinking) {
      const who = thinking === 'dog' ? 'dog' : 'me'
      const bubble = options.bubble
      const w = host.clientWidth
      const h = host.clientHeight
      const unit = (w / (camera.right - camera.left)) * camera.zoom
      const screenX = (id: RoomPickId) => {
        world.copy(groups[id].userData.home as THREE.Vector3).add(anchors[id]).project(camera)
        return (world.x * 0.5 + 0.5) * w
      }
      const objectX = who === 'me' && me.goal ? screenX(me.goal) : -1
      world.copy(groups[who].userData.home as THREE.Vector3).add(anchors[who])
      world.y -= who === 'me' ? 0.45 : 0.3
      world.project(camera)
      const headX = (world.x * 0.5 + 0.5) * w
      const headY = (-world.y * 0.5 + 0.5) * h
      const bw = bubble.offsetWidth
      const bh = bubble.offsetHeight
      const gap = (who === 'me' ? 0.72 : 0.55) * unit
      const fits = { right: headX + gap + bw <= w - 8, left: headX - gap - bw >= 8 }
      const prefer = objectX >= 0 && objectX > headX ? 'left' : 'right'
      const side = fits[prefer] ? prefer : fits.right ? 'right' : fits.left ? 'left' : headY - 0.75 * unit - bh >= 8 ? 'above' : 'below'
      bubble.dataset.side = side
      if (side === 'right' || side === 'left') {
        bubble.style.left = `${headX + (side === 'right' ? gap : -gap)}px`
        bubble.style.top = `${Math.max(bh / 2 + 8, Math.min(h - bh / 2 - 8, headY - 10))}px`
      } else {
        const x = Math.max(bw / 2 + 8, Math.min(w - bw / 2 - 8, headX))
        bubble.style.left = `${x}px`
        bubble.style.top = `${side === 'above' ? headY - 0.75 * unit : headY + 1.25 * unit}px`
        bubble.style.setProperty('--tail', `${headX - x}px`)
      }
    }
    options.bubble.classList.toggle('is-on', thinking !== null)

    renderer.render(scene, camera)
  }
  resize()
  raf = requestAnimationFrame(frame)

  return {
    go,
    dispose: () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      seen.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('pointercancel', onLeave)
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (mesh.geometry) mesh.geometry.dispose()
        for (const m of Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []) {
          const map = (m as THREE.MeshBasicMaterial).map
          if (map) map.dispose()
          m.dispose()
        }
      })
      renderer.dispose()
      canvas.remove()
      sky.remove()
      tag.remove()
    },
  }
}
