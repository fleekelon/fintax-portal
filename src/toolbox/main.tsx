import React, { useState, useEffect, useLayoutEffect, useRef, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Check, ChevronRight, Copy, Download, HelpCircle, LockKeyhole, Search, Share2, X } from 'lucide-react';
import QR from 'qrcode-generator';
import { LINKS, PORTAL_METRICS } from '../config/fintaxConfig';
import imaCode from '../../public/media/ima_qr.png?inline';
import { Art } from './Art';
import { catalog, download, groups, offline, siteUrl, urlFor, type Route, type Tool } from './catalog';
import { unsaved } from './Shared';
import './tools.css';

const Pricing = lazy(() => import('./Pricing'));
const Tax = lazy(() => import('./Tax'));
const Tracker = lazy(() => import('./Tracker'));
const Docs = lazy(() => import('./Documents'));
const Workbench = lazy(() => import('./Workbench'));
const mount = document.querySelector<HTMLDivElement>('#root')!;
const base = (mount.dataset.tool || 'tools') as Route;
const readRoute = (): Route => {
  const hash = location.hash.slice(1);
  return offline && (hash === 'tools' || catalog.some(t => t.id === hash)) ? hash as Route : base;
};
type Popup = 'knowledge' | 'help' | Route;
const find = (id: string) => catalog.find(t => t.id === id);
const title = (id: Route) => find(id)?.name || '跨境电商工具箱';

function Logo(){
  return <a href={urlFor('tools')} className="logo" aria-label="FinTax 工具箱首页">
    <svg width="31" height="31" viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="7" fill="#086550"/><path fill="#c9fca5" d="M6 6H23L20 10H6ZM6 12H19L16 16H6ZM6 18H13L10 22H6Z"/></svg>
    FinTax
  </a>;
}

// Only the original app code and styles are copied, never the DOM or the user's inputs.
function saveStandalone(id: Route) {
  const doc = document.implementation.createHTMLDocument(title(id)+' · FinTax');
  doc.documentElement.lang = 'zh-CN';
  for(const n of document.querySelectorAll('meta[charset],meta[name="viewport"],meta[http-equiv],style#base-css')) doc.head.append(n.cloneNode(true));
  const root=doc.createElement('div');root.id='root';root.dataset.tool=id;doc.body.append(root);
  doc.body.append(document.querySelector('#entry-js')!.cloneNode(true));
  download(new Blob(['<!doctype html>',doc.documentElement.outerHTML],{type:'text/html;charset=UTF-8'}),'FinTax-'+title(id)+'.html');
}
function Modal({which,close}:{which:Popup;close:()=>void}) {
  const el=useRef<HTMLDialogElement>(null);
  const [notice,setNotice]=useState('');
  useLayoutEffect(()=>{const dlg=el.current!;dlg.showModal();return ()=>dlg.close()},[]);
  const copy=async(text:string)=>{
    try{await navigator.clipboard.writeText(text);setNotice('已复制')}
    catch{const field=el.current?.querySelector('input');field?.select();setNotice('请复制选中的文字')}
  };
  let content:React.ReactNode, headline:string;
  if(which==='knowledge'){
    headline='跨境电商财税知识库';
    content=<><p>微信扫码进入 IMA，查实操步骤、政策依据和案例。想了解会员权限或团队使用方式，可以联系 Frank。</p>
      <img className="ima" src={imaCode} alt="微信扫码查看 Frank 的跨境电商财税合规知识库" />
      <label>咨询 Frank · 微信号</label>
      <div className="copybar"><input aria-label="微信号" readOnly value={LINKS.wechat} onFocus={e=>e.target.select()}/><button onClick={()=>copy(LINKS.wechat)}><Copy/>复制</button></div></>
  } else if(which==='help'){
    headline='如何使用工具箱';
    content=<div className="privacy"><p><b>先用示例熟悉口径</b>调价、退税和直邮工具可改数字试算。示例不代表你的商品或实际税率，正式业务请核对来源和适用条件。</p>
      <p><b>在这台设备上处理</b>计算无需注册。资料催补会把填写的记录存在当前浏览器，账单工作台只在你点归档或保存汇率后留下汇总。调价、退税、直邮和月结只留在页面里，关闭即清空。共用设备请使用独立浏览器用户，清理缓存前先导出。</p>{offline&&<p><b>离线版的存放位置</b>记录存在浏览器的本地文件区，同一浏览器打开的其他本地网页也可能读到。请只打开可信的本地网页文件。</p>}<p></p>
      <p><b>只分享工具入口</b>链接不含填写内容。导出文件会带有业务信息，请核对后再发送。外部政策页面和 IMA 需要联网。</p></div>
  } else if(offline){
    headline='保存「'+title(which)+'」';
    content=<><p>这是离线版。可另存一份从该工具打开的干净副本，里面含完整工具箱与示例，不带当前输入和计算结果。</p>
      <button className="solid full" onClick={()=>{saveStandalone(which);setNotice('已请求保存 HTML 文件')}}><Download/>另存离线版</button></>;
  } else {
    headline='分享「'+title(which)+'」';
    const link=new URL(urlFor(which),location.href).href;
    const qr=QR(0,'M');qr.addData(link);qr.make();
    const preview=/^(localhost$|127\.|0\.0\.0\.0|\[|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)|\.(local|localhost|test)$/.test(location.hostname);
    content=<><p>{preview?'本地预览地址，尚未公开。请勿作为对外链接发送。':'扫码直接打开该工具。分享内容不包含你的业务数据。'}</p>
      <img className="qr" src={qr.createDataURL(7,28)} alt="独立入口二维码"/>
      <div className="copybar"><input aria-label="工具直达链接" readOnly value={link} onFocus={e=>e.target.select()}/><button className="solid" onClick={()=>copy(link)}><Copy/>复制链接</button></div>
      <a className="saveqr" download={'FinTax-'+title(which)+'.gif'} href={qr.createDataURL(16,64)}><Download/>保存二维码</a></>;
  }
  return <dialog className="ft-dialog" ref={el} aria-labelledby="modaltitle" onCancel={close} onClick={e=>{if(e.target===el.current)close()}}>
    <div className="dialog-body"><div className="ft-flex"><h2 id="modaltitle">{headline}</h2><button aria-label="关闭" className="square" onClick={close}><X/></button></div>
      {content}<div className="copied" role="status">{notice&&<><Check/>{notice}</>}</div>
    </div>
  </dialog>
}
function Directory({share}:{share:(t:Popup)=>void}) {
  const [key,setKey]=useState(''), [group,setGroup]=useState(0);
  const search=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    const focus=(e:KeyboardEvent)=>{if(e.key==='/'&&document.activeElement!==search.current&&!document.querySelector('dialog[open]')){e.preventDefault();search.current?.focus()}};
    window.addEventListener('keydown',focus); return ()=>window.removeEventListener('keydown',focus)
  },[]);
  const matches=catalog.filter(t=>(!group||group===t.group) && [t.name,t.tip,t.tags,groups[t.group]].join('').toLowerCase().includes(key.trim().toLowerCase()));
  return <>
    <section className="dir-lead">
      <div><h1>跨境电商工具箱</h1><p>查账单、算报价、催资料。免费，不用登录，账单只在你的设备上处理。</p></div>
      <div className="search"><Search/><input aria-label="搜索工具" ref={search} type="text" placeholder="搜索工具或关键词" value={key} onChange={e=>setKey(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&matches.length===1)location.href=urlFor(matches[0].id);if(e.key==='Escape')setKey('')}}/>{key?<button className="plain" aria-label="清空搜索" onClick={()=>{setKey(''); search.current?.focus()}}><X/></button>:<kbd>/</kbd>}</div>
    </section>
    <div className="ft-flex filters">
      <div className="filter-row" role="group" aria-label="工具分类">
        {groups.map((g,i)=><button key={g} aria-pressed={group===i} onClick={()=>setGroup(i)}>{g}<small>{i===0?catalog.length:catalog.filter(t=>t.group===i).length}</small></button>)}
      </div>
      <span className="safe-text"><LockKeyhole/>本机处理 · 无需登录</span>
    </div>
    <section className="tool-grid" aria-label="工具列表">
      {matches.map((t)=><article key={t.id} style={{'--tint':t.bg,'--ink':t.color} as React.CSSProperties}>
        <a className="card-link" href={urlFor(t.id)}>
          <div className="art-band"><span>{groups[t.group]}</span><Art tool={t}/></div>
          <div className="card-copy"><h2>{t.name}<ArrowUpRight/></h2><p>{t.tip}</p></div>
        </a>
        <button className="card-share square" aria-label={(offline?'另存':'分享')+t.name} title={offline?'保存离线副本':'分享链接与二维码'} onClick={()=>share(t.id)}>{offline?<Download/>:<Share2/>}</button>
      </article>)}
    </section>
    {!matches.length&&<section className="box empty" role="status"><Search/><h2>没有找到相符的工具</h2><p>试试“运费”“退税”或“回款”。</p>
      <button onClick={()=>{setGroup(0);setKey('')}}>查看全部</button></section>}
  </>
}
function ToolView({tool:t}:{tool:Tool}){
  switch(t.id){
    case 'pricing':return <Pricing/>;
    case 'rebate':case 'eu-cost':return <Tax kind={t.id}/>;
    case 'workbench':return <Workbench/>;
    case 'documents':return <Docs/>;
    case 'reconcile':return <Tracker/>;
  }
}
function App(){
  const [route,change]=useState(readRoute);
  const [modal,show]=useState<Popup|null>(null);
  useEffect(()=>{
    let now=readRoute();
    const update=()=>{
      const next=readRoute();
      if(next===now)return;
      if(unsaved.current&&!confirm('当前内容只留在本页，切换后会清空。确认离开？')){
        history.replaceState(null,'','#'+now);return;
      }
      now=next;change(next);show(null);window.scrollTo(0,0);
    };
    window.addEventListener('hashchange',update);return ()=>window.removeEventListener('hashchange',update)
  },[]);
  useEffect(()=>{document.title=title(route)+' · FinTax'},[route]);
  const current=find(route);
  return <>
    <header className="ft-head"><div className="wrap ft-flex">
      <div className="nav-left"><Logo/><span className="divider"/><a href={urlFor('tools')} className="nav-home">{current&&<ArrowLeft/>}免费工具箱</a></div>
      <div className="toolbar">
        <button className="plain help" aria-label="使用说明" onClick={()=>show('help')}><HelpCircle/><span>使用说明</span></button>
        {current?<button className="head-kb" onClick={()=>show('knowledge')}><BookOpen/>财税知识库<ArrowUpRight/></button>
          :!offline&&<a className="head-link" href={siteUrl('plugin.html')}>关于插件</a>}
      </div>
    </div></header>
    <main className="wrap">
      {!current ? <Directory share={show}/> : <>
        <div className="detail-heading ft-flex"><div><h1>{current.name}</h1><p>{current.tip}</p></div>
          <button className="share" onClick={()=>show(route)}>{offline?<><Download/>离线副本</>:<><Share2/>分享工具</>}</button>
        </div>
        <Suspense fallback={<p className="box">正在打开工具…</p>}><ToolView key={route} tool={current}/></Suspense>
        <nav className="related" aria-label="其他工具"><a href={urlFor('tools')}><ArrowLeft/>全部工具</a>
          {catalog.filter(t=>t.id!==route).map(t=><a key={t.id} href={urlFor(t.id)}>{t.name}<ChevronRight/></a>)}</nav>
      </>}
      <aside className="ft-promo"><BookOpen/><div><h3>跨境电商财税知识库</h3><p>工具算出差额后，来这里查政策依据和操作步骤。{PORTAL_METRICS.imaFreePublicGuides} 篇可以免费看。</p></div><button onClick={()=>show('knowledge')}>查看知识库<ArrowRight/></button></aside>
    </main>
    <footer className="wrap ft-foot"><span>FinTax · 仅作经营试算与资料整理，正式申报请复核。</span>
      <div>{!offline&&<><a href={siteUrl('plugin.html')}>关于插件</a><a href={siteUrl('toolbox-notices.txt')}>开源声明</a></>}<button className="plain" onClick={()=>show('help')}>使用说明</button>
        <button className="plain" onClick={()=>show('tools')}>{offline?'保存工具箱':'分享工具箱'}</button></div>
    </footer>
    {modal&&<Modal which={modal} close={()=>show(null)}/>}
  </>;
}

createRoot(mount).render(<App/>);
