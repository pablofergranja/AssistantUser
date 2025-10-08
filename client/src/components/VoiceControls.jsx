import React from 'react'
import { useSpeech } from '../hooks/useSpeech.js'

export default function VoiceControls({ controls }){
  const fallback = useSpeech()
  const { isSupported, voices, voiceName, setVoiceName, lang, setLang } = controls || fallback
  if (!isSupported) return null
  const langs = [ { id: 'es', label: 'ES' }, { id: 'en', label: 'EN' } ]
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '8px 0' }}>
      <label>Idioma:</label>
      <select value={lang} onChange={(e)=>setLang(e.target.value)}>
        {langs.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}
      </select>
      <label>Voz:</label>
      <select value={voiceName} onChange={(e)=>setVoiceName(e.target.value)}>
        <option value="">Auto</option>
        {voices.map(v => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}
      </select>
    </div>
  )
}
