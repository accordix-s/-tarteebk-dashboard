import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
// Records shim: نفس واجهة حفظ النسخة التجريبية، تعمل على Vercel بدون باك إند
const origFetch = window.fetch.bind(window)
window.fetch = async (input:any, init:any={}) => {
  const url = typeof input==='string'?input:input.url
  if(url==='actions' || url.endsWith('/actions')){
    const body=JSON.parse(init.body||'{}'); const {action,args={}}=body
    const key='tarteebk_'+(args.collection||'items')
    const load=()=>{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return[]}}
    const save=(v:any)=>localStorage.setItem(key,JSON.stringify(v))
    let data:any=null; let recs=load()
    if(action==='records.list') data={records:recs}
    else if(action==='records.create'){const r={id:Date.now().toString(36)+Math.random().toString(36).slice(2,8),value:args.value};recs.push(r);save(recs);data=r}
    else if(action==='records.put'){let r=recs.find((x:any)=>x.id===args.id);if(r)r.value=args.value;else{r={id:args.id,value:args.value};recs.push(r)}save(recs);data=r}
    else if(action==='records.replace'){let r=recs.find((x:any)=>x.id===args.id);if(r){r.value=args.value;save(recs)}data=r||null}
    else if(action==='records.get') data=recs.find((x:any)=>x.id===args.id)||null
    else if(action==='records.delete'){save(recs.filter((x:any)=>x.id!==args.id));data={deleted:true}}
    return new Response(JSON.stringify({data}),{status:200,headers:{'content-type':'application/json'}})
  }
  return origFetch(input,init)
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>)
