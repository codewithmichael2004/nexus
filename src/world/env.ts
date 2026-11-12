import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useStore } from '../state/store'

/**
 * Live, smoothly-interpolated environment values. Components read these every
 * frame instead of subscribing to React state, so transitions cost no renders.
 */
export const env = {
  day: 1, // 1 = full day, 0 = full night
  rain: 0,
  snow: 0,
  fog: 0,
  clear: 1,
  overcast: 0,
  flash: 0,
  aurora: 0,
  time: 0,
  sunDir: new THREE.Vector3(0.4, 0.6, 0.3).normalize(),
  moonDir: new THREE.Vector3(-0.5, 0.45, -0.4).normalize(),
  horizon: new THREE.Color(),
  fogColor: new THREE.Color(),
}

const DAY_HOR = new THREE.Color('#6377c8')
const NIGHT_HOR = new THREE.Color('#120c2e')
const GREY_DAY = new THREE.Color('#6a7290')
const GREY_NIGHT = new THREE.Color('#0b0d18')
const FOG_DAY = new THREE.Color('#8390c0')
const FOG_NIGHT = new THREE.Color('#151a30')
const tmp = new THREE.Color()

const approach = (cur: number, target: number, rate: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-rate * dt))

let nextThunder = 0

/** Advances `env` toward the targets in the store. Mount once. */
export function EnvController() {
  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const s = useStore.getState()
    env.time = state.clock.elapsedTime

    env.day = approach(env.day, s.isNight ? 0 : 1, 1.1, dt)
    env.rain = approach(env.rain, s.weather === 'rain' ? 1 : 0, 0.9, dt)
    env.snow = approach(env.snow, s.weather === 'snow' ? 1 : 0, 0.9, dt)
    env.fog = approach(env.fog, s.weather === 'fog' ? 1 : 0, 0.8, dt)
    env.clear = approach(env.clear, s.weather === 'clear' ? 1 : 0, 0.9, dt)
    env.aurora = approach(env.aurora, s.allFound ? 1 : 0, 0.4, dt)
    env.overcast = Math.max(env.rain * 0.95, env.snow * 0.7, env.fog * 0.65)

    // Sun arcs below the horizon at night, the moon rises opposite.
    const elev = THREE.MathUtils.lerp(-0.45, 0.62, env.day)
    env.sunDir.set(Math.cos(0.7) * Math.cos(elev), Math.sin(elev), Math.sin(0.7) * Math.cos(elev)).normalize()
    const melev = THREE.MathUtils.lerp(0.55, -0.4, env.day)
    env.moonDir.set(-0.75 * Math.cos(melev), Math.sin(melev), -0.66 * Math.cos(melev)).normalize()

    env.horizon.copy(NIGHT_HOR).lerp(DAY_HOR, env.day)
    tmp.copy(GREY_NIGHT).lerp(GREY_DAY, env.day)
    env.horizon.lerp(tmp, env.overcast * 0.75)
    env.fogColor.copy(env.horizon)
    tmp.copy(FOG_NIGHT).lerp(FOG_DAY, env.day)
    env.fogColor.lerp(tmp, Math.min(1, env.fog * 1.2 + env.snow * 0.5))

    // Lightning during storms
    env.flash = Math.max(0, env.flash - dt * 3.2)
    if (env.rain > 0.7 && env.time > nextThunder) {
      if (nextThunder !== 0) {
        env.flash = 1
        thunder()
      }
      nextThunder = env.time + 7 + Math.random() * 12
    }

    const scene = state.scene
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(env.fogColor)
      scene.fog.density = 0.0017 + env.fog * 0.0135 + env.rain * 0.0035 + env.snow * 0.004
    }
    scene.environmentIntensity = 0.18 + env.day * 0.75 * (1 - env.overcast * 0.4)
  })
  return null
}

let thunderHook: (() => void) | null = null
export const setThunderHook = (fn: () => void) => {
  thunderHook = fn
}
function thunder() {
  thunderHook?.()
}
