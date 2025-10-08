import React from 'react'
import 'katex/dist/katex.min.css'
import { BlockMath, InlineMath } from 'react-katex'

function safeParseJSON(input){
  if (!input) return null
  if (typeof input === 'object') return input
  try { return JSON.parse(input) } catch { return null }
}

export default function CanonicalViewer({ canonicalString }){
  const parsed = safeParseJSON(canonicalString)
  if (!parsed || !parsed.canonical) return null
  const c = parsed.canonical
  return (
    <div style={{ border: '1px solid #e5e5e5', borderRadius: 8, padding: 16, background: '#fff' }}>
      <h3 style={{ marginTop: 0 }}>Problema</h3>
      {c.problem?.statement_tex && <BlockMath math={c.problem.statement_tex} />}
      {c.problem?.topic && <p style={{ color: '#666' }}>Tema: {c.problem.topic}</p>}

      <h3>Pasos ✅</h3>
      <ol>
        {(c.steps || []).map((s) => (
          <li key={s.step_id} style={{ marginBottom: 12, paddingBottom: 8, borderBottom: '1px dashed #eee' }}>
            {s.work_tex && <BlockMath math={s.work_tex} />}
            {s.result_tex && <p><strong>Resultado:</strong> <InlineMath math={s.result_tex} /></p>}
            <p style={{ color:'#444', marginTop: 4 }}>{humanExplain(s)}</p>
            {Array.isArray(c.rubric) && c.rubric.find(r => r.step_id === s.step_id) && (
              <p style={{ color:'#0b5', marginTop: 4 }}>Puntos: {c.rubric.find(r => r.step_id === s.step_id)?.points}</p>
            )}
          </li>
        ))}
      </ol>

      <h3>Ecuaciones clave ✍️</h3>
      <div>
        {(c.steps || []).map((s) => (
          s.output_expr_tex ? <div key={s.step_id + '-out'}><InlineMath math={s.output_expr_tex} /></div> : null
        ))}
      </div>

  <h3>Solución 🎯</h3>
      {c.results?.answer_tex && <BlockMath math={c.results.answer_tex} />}

      {/* Validation badge */}
      {renderValidation(c)}

      {c.render?.speakable_summary && (
        <p style={{ marginTop: 12, color: '#333' }}>{c.render.speakable_summary}</p>
      )}

      {/* Practice prompt */}
      <div style={{ marginTop: 16, paddingTop: 8, borderTop: '1px dashed #ddd' }}>
        <strong>¿Continuar?</strong>
        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <PracticeButton textVariant="Resolver otra similar" seed={c.problem?.statement_tex} type="similar" />
          <PracticeButton textVariant="Un poco más difícil" seed={c.problem?.statement_tex} type="harder" />
          <PracticeButton textVariant="Con fracciones" seed={c.problem?.statement_tex} type="fractions" />
        </div>
      </div>
    </div>
  )
}

function humanExplain(s){
  // Tiny heuristic explanations by transform
  switch (s.transform) {
    case 'algebra':
    case 'solving':
      return 'Aplicamos operaciones equivalentes a ambos lados para aislar la incógnita.'
    case 'integration':
      return 'Usamos una regla de integración apropiada.'
    case 'differentiation':
      return 'Derivamos usando reglas conocidas.'
    default:
      return 'Paso intermedio para avanzar hacia la solución.'
  }
}

function renderValidation(c){
  const v = c.validation
  if (!v) return null
  const pass = v.symbolic_equivalence === true || v.status === 'pass'
  return (
    <div style={{ marginTop: 8 }}>
      {pass ? (
        <span style={{ background:'#eaffea', border:'1px solid #7dd97d', color:'#207020', padding:'4px 8px', borderRadius: 6 }}>Verificado</span>
      ) : (
        <span style={{ background:'#fff2f2', border:'1px solid #f2aaaa', color:'#a02020', padding:'4px 8px', borderRadius: 6 }}>Revisar</span>
      )}
    </div>
  )
}

function PracticeButton({ textVariant, seed, type }){
  function craftPrompt(){
    switch(type){
      case 'similar': return `Propón un ejercicio muy parecido a ${seed} y pídeme resolverlo paso a paso.`
      case 'harder': return `Propón un ejercicio de dificultad ligeramente mayor que ${seed} y guíame con pistas.`
      case 'fractions': return `Propón una variación de ${seed} con fracciones y muéstrame los pasos.`
      default: return 'Propón un ejercicio de práctica y guíame.'
    }
  }
  function onClick(){
    const evt = new CustomEvent('practice-request', { detail: { prompt: craftPrompt() } })
    window.dispatchEvent(evt)
  }
  return <button onClick={onClick}>{textVariant}</button>
}
