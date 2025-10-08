import { useEffect, useMemo, useState } from 'react'

export function useSpeech(defaultLang = 'es') {
  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const [voices, setVoices] = useState([])
  const [voiceName, setVoiceName] = useState('')
  const [lang, setLang] = useState(defaultLang)

  useEffect(() => {
    if (!isSupported) return
    const load = () => setVoices(window.speechSynthesis.getVoices())
    load()
    window.speechSynthesis.onvoiceschanged = load
    return () => { window.speechSynthesis.onvoiceschanged = null }
  }, [isSupported])

  const selectedVoice = useMemo(() => voices.find(v => v.name === voiceName) || null, [voices, voiceName])

  function speak(text, opts = {}) {
    if (!isSupported || !text) return
    const { rate = 1, pitch = 1, volume = 1 } = opts
    const utter = new SpeechSynthesisUtterance(text)
    const langCode = lang === 'en' ? 'en-US' : 'es-ES'
    utter.lang = langCode
    utter.rate = rate
    utter.pitch = pitch
    utter.volume = volume
    if (selectedVoice) utter.voice = selectedVoice
    else {
      const preferred = voices.find(v => v.lang?.toLowerCase().startsWith(lang === 'en' ? 'en' : 'es'))
      if (preferred) utter.voice = preferred
    }
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utter)
  }

  function stop() { if (isSupported) window.speechSynthesis.cancel() }

  return { isSupported, speak, stop, voices, voiceName, setVoiceName, lang, setLang }
}
