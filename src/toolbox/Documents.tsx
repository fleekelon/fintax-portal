import { useEffect, useRef } from 'react';
import documentApp from './documents-app.html?raw';

// The proven standalone tracker retains its own dialogs, CSP, storage and export logic.
const embedded = documentApp.replace('</head>', `<style>
  :root{--paper:#f6f7f4}
  header,.hero-row>div:first-child{display:none}
  main{width:100%;max-width:none}
  .hero-row{margin:0 0 14px}
  .top-actions{gap:7px}
  @media(max-width:720px){
    .dashboard{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
    .control-strip,.notice-bar{align-items:flex-start}
    .top-actions{display:flex;flex-wrap:wrap}
    .control-group{min-width:0;flex-wrap:wrap}
    .control-strip{gap:10px;padding:12px}
    dialog{max-width:94vw}
  }
  </style></head>`);

export default function Documents(){
  const ref=useRef<HTMLIFrameElement>(null);
  useEffect(()=>{
    const frame=ref.current!;
    let sizes:ResizeObserver, dialogs:MutationObserver, moved=()=>{};
    const follow=()=>moved();
    const bind=()=>{
      sizes?.disconnect();dialogs?.disconnect();
      const doc=frame.contentDocument;
      if(!doc?.body)return;
      // iframe 与内容同高，里面的 fixed 元素要按外层视口换算位置。
      let shown:HTMLDialogElement|null=null;
      const sync=()=>{
        const toast=doc.querySelector<HTMLElement>('#toast');
        if(toast){
          const box=frame.getBoundingClientRect();
          toast.style.bottom='auto';
          toast.style.top=Math.max(10,Math.min(box.height,window.innerHeight-box.top)-toast.offsetHeight-22)+'px';
        }
        const dialog=doc.querySelector<HTMLDialogElement>('dialog[open]');
        if(dialog!==shown){
          if(shown)sizes.unobserve(shown);
          if(dialog){
            // 弹窗不能高过 iframe 顶边，先让 iframe 贴近屏幕顶部，底部按钮才留在屏幕内。
            const top=frame.getBoundingClientRect().top;
            if(top>0)window.scrollBy({top,behavior:'instant'});
            sizes.observe(dialog);
          }
          shown=dialog;
        }
        if(!dialog)return;
        const y=frame.getBoundingClientRect().top;
        dialog.style.maxHeight=Math.max(200,window.innerHeight-Math.max(0,y)-20)+'px';
        const offset=Math.max(10,Math.min(frame.clientHeight-dialog.offsetHeight-10,(window.innerHeight-dialog.offsetHeight)/2-y));
        dialog.style.marginBlock='0';dialog.style.top=offset+'px';
      };
      moved=sync;
      sizes=new ResizeObserver(()=>{frame.style.height=Math.max(560,Math.ceil(doc.body.getBoundingClientRect().height)+24)+'px';sync()});
      sizes.observe(doc.body);
      dialogs=new MutationObserver(sync);
      dialogs.observe(doc.body,{subtree:true,attributes:true,attributeFilter:['open']});
      const toast=doc.querySelector('#toast');
      if(toast)dialogs.observe(toast,{attributes:true,attributeFilter:['class']});
      sync();
    };
    frame.addEventListener('load',bind);bind();
    window.addEventListener('scroll',follow,{passive:true});window.addEventListener('resize',follow);
    return ()=>{window.removeEventListener('scroll',follow);window.removeEventListener('resize',follow);frame.removeEventListener('load',bind);sizes?.disconnect();dialogs?.disconnect()};
  },[]);
  return <><p className="doc-alert">先看虚构样例，记自己的数据时样例会自动清除。建议用企业代号。记录留在当前浏览器，请定期导出备份。按约定日期提醒，不判断法定期限。</p>
    <iframe ref={ref} className="documents-frame" title="出口批次资料催补表" srcDoc={embedded}/>
  </>
}
