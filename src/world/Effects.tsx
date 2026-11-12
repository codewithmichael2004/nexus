import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useStore, type Quality } from '../state/store'
import { saveScreenshot } from '../lib/screenshot'
import { AREAS } from './config'

/** Renders the scene ourselves when post-processing is off (low quality). */
function PlainRender() {
  useFrame(({ gl, scene, camera }) => gl.render(scene, camera), 1)
  return null
}

/**
 * Reads the canvas right after the final frame has been drawn (priority 2,
 * after the composer at priority 1) so captures include bloom and grading
 * without needing preserveDrawingBuffer.
 */
function Capture() {
  const handled = useRef(useStore.getState().screenshotRequest)
  useFrame(({ gl }) => {
    const s = useStore.getState()
    if (s.screenshotRequest === handled.current) return
    handled.current = s.screenshotRequest
    try {
      const dataUrl = gl.domElement.toDataURL('image/png')
      void saveScreenshot(dataUrl, AREAS[s.area].name)
        .then(() => s.pushToast({ kind: 'info', title: 'Screenshot saved', body: 'Check your downloads folder.' }))
        .catch((err: unknown) => {
          console.error(err)
          s.sfx('error')
          s.pushToast({ kind: 'error', title: 'Screenshot failed', body: 'Your browser blocked the capture.' })
        })
    } catch (err) {
      console.error(err)
      s.pushToast({ kind: 'error', title: 'Screenshot failed', body: 'Your browser blocked the capture.' })
    }
  }, 2)
  return null
}

export function Effects({ quality }: { quality: Quality }) {
  return (
    <>
      {quality === 'low' ? (
        <PlainRender />
      ) : (
        <EffectComposer multisampling={quality === 'high' ? 4 : 0} enableNormalPass={false}>
          <Bloom mipmapBlur intensity={quality === 'high' ? 0.95 : 0.8} luminanceThreshold={0.85} luminanceSmoothing={0.25} radius={0.72} />
          <Vignette offset={0.32} darkness={0.55} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
      <Capture />
    </>
  )
}
