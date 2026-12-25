import { useEffect, useLayoutEffect, useRef } from 'react';
import { X, RotateCcw } from 'lucide-react';

export function Editor({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  // 卸载前同步关闭，浏览器才会把焦点还给打开弹窗的按钮。
  useLayoutEffect(()=>{const dlg=ref.current!;dlg.showModal();return ()=>dlg.close()},[]);
  return <dialog className="ft-dialog edit" ref={ref} onCancel={close} aria-label={title}>
    <div className="dialog-body"><div className="ft-flex"><h2>{title}</h2>
      <button type="button" className="square" aria-label="关闭" onClick={close}><X/></button>
    </div>{children}</div>
  </dialog>
}
// 只留在页面里的输入，离开前提醒。离线版靠哈希切换，不会触发 beforeunload，由 main.tsx 询问。
export const unsaved={current:false};
export function useUnsaved(dirty:boolean){
  useEffect(()=>{
    unsaved.current=dirty;
    if(!dirty)return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault()};
    window.addEventListener('beforeunload',warn);
    return ()=>{unsaved.current=false;window.removeEventListener('beforeunload',warn)};
  },[dirty]);
}
export function Reset({onClick}:{onClick:()=>void}){
  return <button className="plain" onClick={onClick}><RotateCcw/>重置示例</button>
}
export function Field({label,value,unit,onChange,invalid=false,placeholder}:{
  label:string;value:string;unit:string;onChange:(value:string)=>void;invalid?:boolean;placeholder?:string;
}){
  return <label className="ft-field">{label}<span className="ft-input"><input inputMode="decimal" autoComplete="off" placeholder={placeholder} maxLength={18} aria-label={label} aria-invalid={invalid} value={value} onChange={e=>onChange(e.target.value)}/><i>{unit}</i></span></label>
}
