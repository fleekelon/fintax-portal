import { useEffect, useState } from 'react';
import FintaxWorker from '../browser-engine/fintaxWorker.js?worker&inline';
import { createLocalApiRouter } from '../browser-engine/localApiRouter';
import { FinTaxWorkbench, setLocalApiTransport } from '../vendor/fintax/workbench-ui';
import { offline } from './catalog';

export default function Workbench(){
  const [ready,setReady]=useState('loading');
  const [nonce,reset]=useState(0);
  useEffect(()=>{
    let mounted=true;
    // file: pages can block module workers. The built-in fallback uses the same parser.
    const router=createLocalApiRouter(offline?{}:{workerFactory:()=>new FintaxWorker()});
    const off=router.onExternalReset(()=>reset(n=>n+1));
    setLocalApiTransport(router);
    router.warmup().then(result=>{if(mounted)setReady(result.ready?'ready':'error')}).catch(()=>{if(mounted)setReady('error')});
    return ()=>{mounted=false;off();router.dispose();setLocalApiTransport(null)};
  },[]);
  return <div className="bench">
    <div className="ft-flex note"><span>本机解析账单，浏览器可保留汇总和手填信息。共用设备请使用独立用户。</span>
      {!offline&&<a href="../workbench.html">原版工作台 ↗</a>}
    </div>
    {ready==='ready'?<FinTaxWorkbench lang="zh" surface="sidebar" externalResetNonce={nonce}/>:<p className="box" role="status">{ready==='error'?'未能启动本地解析，请用新版 Edge 或 Chrome 打开。':'正在启动本机解析…'}</p>}
  </div>
}
