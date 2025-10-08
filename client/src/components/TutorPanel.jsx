import React, { useEffect, useMemo } from 'react'
import { useSpeech } from '../hooks/useSpeech.js'

export default function TutorPanel({ events }){
  const { isSupported, speak, stop } = useSpeech()

  const draft = useMemo(() => events.filter(e=>e.type==='draft').slice(-1)[0]?.payload?.message || '', [events])
  const summary = useMemo(() => {
    const can = events.filter(e=>e.type==='canonicalReady').slice(-1)[0]?.payload?.canonical
    if (!can) return ''
    try { const j = JSON.parse(can); return j?.canonical?.render?.speakable_summary || '' } catch { return '' }
  }, [events])

  useEffect(()=>() => stop(), [stop])

  return (
    <div style={{ border: '1px solid #e5e5e5', borderRadius: 8, padding: 12, background: '#fff' }}>
      <h3 style={{ marginTop: 0 }}>Tu Tutor</h3>
      <div style={{ marginBottom: 8 }}>
        <strong>Orientación rápida:</strong>
        <p style={{ whiteSpace: 'pre-wrap', margin: '6px 0' }}>{draft || '—'}</p>
        {isSupported && draft && <button onClick={()=>speak(draft)}>Escuchar</button>}
      </div>
      <div>
        <strong>Resumen explicativo:</strong>
        <p style={{ whiteSpace: 'pre-wrap', margin: '6px 0' }}>{summary || '—'}</p>
        {isSupported && summary && <button onClick={()=>speak(summary)}>Escuchar</button>}
      </div>
    </div>
  )
}
