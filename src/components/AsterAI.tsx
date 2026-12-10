'use client';
import {useState} from 'react';
export default function AsterAI() {
 const [open,setOpen]=useState(false);const [q,setQ]=useState('');const [answer,setAnswer]=useState('');
 if(process.env.NEXT_PUBLIC_ASTER_AI_ENABLED!=='true')return null;
 return <aside className="fixed bottom-5 right-5 z-50 max-w-[90vw] rounded-xl bg-white p-4 text-black shadow-xl"><button onClick={()=>setOpen(!open)} aria-expanded={open}>ASTER AI</button>{open&&<form className="mt-3 flex w-72 max-w-full flex-col gap-3" onSubmit={e=>{e.preventDefault();setAnswer('Live AI is not enabled. Please use the website product catalogue or contact the sales team.');}}><label htmlFor="aster-ai-question">Ask about Aster products</label><input id="aster-ai-question" value={q} onChange={e=>setQ(e.target.value)} maxLength={500} className="rounded border p-2"/><button disabled={!q.trim()} type="submit">Ask</button><p aria-live="polite">{answer}</p></form>}</aside>;
}
