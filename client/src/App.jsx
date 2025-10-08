import React, { useEffect, useMemo, useRef, useState } from 'react'
import CanonicalViewer from './components/CanonicalViewer.jsx'
import TutorPanel from './components/TutorPanel.jsx'
import VoiceControls from './components/VoiceControls.jsx'
import { useSpeech } from './hooks/useSpeech.js'

function useSSE(threadId, onEvent){
  const cbRef = useRef(onEvent)
  useEffect(() => { cbRef.current = onEvent }, [onEvent])

  useEffect(() => {
    if (!threadId) return
    const es = new EventSource(`/api/events/${threadId}`)
    const handler = (type) => (e) => cbRef.current?.(type, JSON.parse(e.data))
    es.addEventListener('ready', handler('ready'))
    es.addEventListener('heartbeat', handler('heartbeat'))
    es.addEventListener('draft', handler('draft'))
    es.addEventListener('outline', handler('outline'))
    es.addEventListener('canonicalReady', handler('canonicalReady'))
    es.addEventListener('validation', handler('validation'))
    es.addEventListener('final', handler('final'))
    return () => es.close()
  }, [threadId])
}

export default function App(){
  const [mode, setMode] = useState('text') // 'text' | 'voice'
  const [threadId, setThreadId] = useState('')
  const [input, setInput] = useState('')
  const [events, setEvents] = useState([])
  const [canonicalStr, setCanonicalStr] = useState('')
  const mediaRecorderRef = useRef(null)
  const chunksRef = useRef([])
  const [recording, setRecording] = useState(false)
  const speech = useSpeech('es')
  const [uiLang, setUiLang] = useState('es')

  useSSE(threadId, (type, payload) => {
    setEvents((prev) => [...prev, { type, payload, t: Date.now() }])
    if (type === 'canonicalReady' && payload?.canonical) {
      setCanonicalStr(payload.canonical)
    }
  })

  async function ensureSession(){
    if (threadId) return threadId
    const r = await fetch('/api/session', { method: 'POST' })
    const j = await r.json()
    setThreadId(j.threadId)
    return j.threadId
  }

  async function submitText(){
    const tid = await ensureSession()
    await fetch('/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ threadId: tid, text: input, level: 'bachillerato' })
    })
  }

  // Listen to practice prompts from CanonicalViewer and auto-fill+submit
  useEffect(() => {
    function onPractice(e){
      const p = e.detail?.prompt
      if (!p) return
      setInput(p)
      setTimeout(() => submitText(), 50)
    }
    window.addEventListener('practice-request', onPractice)
    return () => window.removeEventListener('practice-request', onPractice)
  }, [])

  async function startRecording(){
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const mr = new MediaRecorder(stream)
    chunksRef.current = []
    mr.ondataavailable = (e) => chunksRef.current.push(e.data)
    mr.onstop = async () => {
      const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
      const fd = new FormData()
      fd.append('audio', blob, 'audio.webm')
      const r = await fetch('/api/transcribe', { method: 'POST', body: fd })
      const j = await r.json()
      if (j.text) setInput(j.text)
    }
    mr.start()
    mediaRecorderRef.current = mr
    setRecording(true)
  }

  function stopRecording(){
    mediaRecorderRef.current?.stop()
    setRecording(false)
  }

  return (
    <div style={{ maxWidth: 980, margin: '0 auto', padding: 16, fontFamily: 'system-ui', background: '#f7f7f9', minHeight: '100vh' }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <h1 style={{ margin: 0 }}>Math Tutor</h1>
        <div>
          <label style={{ marginRight: 6 }}>UI:</label>
          <select value={uiLang} onChange={(e)=>setUiLang(e.target.value)}>
            <option value="es">ES</option>
            <option value="en">EN</option>
          </select>
        </div>
      </div>
      <p style={{ color: '#444' }}>{uiLang==='es' ? 'Entrada por texto o voz. El asistente Vocal guía rápido; el Deep Worker entrega solución completa.' : 'Enter by text or voice. The Vocal assistant guides quickly; the Deep Worker provides the full solution.'}</p>

      <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
        <button onClick={() => setMode('text')} disabled={mode==='text'}>Texto</button>
        <button onClick={() => setMode('voice')} disabled={mode==='voice'}>Voz</button>
      </div>

  <VoiceControls controls={speech} />
  {mode === 'text' ? (
        <div>
          <textarea rows={5} style={{ width: '100%' }} placeholder="Describe el problema de mates..." value={input} onChange={(e)=>setInput(e.target.value)} />
          <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
            <button onClick={submitText} disabled={!input.trim()}>Enviar</button>
            <button onClick={()=>{ setEvents([]); setCanonicalStr(''); }}>
              Limpiar
            </button>
          </div>
        </div>
      ) : (
        <div>
          <div style={{ display: 'flex', gap: 8 }}>
            {!recording ? (
              <button onClick={startRecording}>Grabar</button>
            ) : (
              <button onClick={stopRecording}>Detener</button>
            )}
            <button onClick={submitText} disabled={!input.trim()}>Transcribir y enviar</button>
          </div>
          <p><strong>Transcripción:</strong> {input || '—'}</p>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 16 }}>
        <div>
          <TutorPanel events={events} />
          <h2>{uiLang==='es' ? 'Plan (Outline)' : 'Plan (Outline)'}</h2>
          <div style={{ border: '1px solid #eee', borderRadius: 8, padding: 12, background: '#fff', minHeight: 80 }}>
            {(() => { try { const p = JSON.parse(events.filter(e => e.type==='outline').slice(-1)[0]?.payload?.plan || 'null'); return p?.plan?.map(s => `• ${s.goal}`).join('\n') || '—'; } catch { return '—' } })()}
          </div>
        </div>
        <div>
          <h2 style={{ marginTop: 0 }}>{uiLang==='es' ? 'Solución (Deep Worker)' : 'Solution (Deep Worker)'}</h2>
          {canonicalStr ? <CanonicalViewer canonicalString={canonicalStr} /> : (
            <div style={{ border: '1px solid #eee', borderRadius: 8, padding: 12, background: '#fff', minHeight: 120 }}>{uiLang==='es' ? 'Esperando solución…' : 'Waiting for solution…'}</div>
          )}
        </div>
      </div>

      <details style={{ marginTop: 16 }}>
        <summary>Eventos (debug)</summary>
        <ul>
          {events.map((e, i) => (
            <li key={i}><code>{e.type}</code>: {typeof e.payload === 'string' ? e.payload : JSON.stringify(e.payload)}</li>
          ))}
        </ul>
      </details>
    </div>
  )
}
