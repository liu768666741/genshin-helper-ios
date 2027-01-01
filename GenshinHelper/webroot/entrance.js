'use strict';
(function(){
const bridge=window.AndroidBridge
const errors={
 CONNECT:'未连到本服，请确认允许助手使用 WLAN 和移动数据后再试。',
 LOCAL_KEY:'设备安全组件暂不可用，请解锁手机后重开助手。若仍失败，请向服主反馈 K1。',
 SIGN:'未能完成本机签名，请重开助手。若仍失败，请向服主反馈 K2。',
 OPEN:'本机未能打开指令库，请重开助手。若仍失败，请向服主反馈 K3。',
 HANDSHAKE:'登录验证服务未响应，请稍后重试。若仍失败，请向服主反馈 H1。',
 NOT_VERIFIED:'设备验证未通过，请用服主发布的完整安装包重试。若仍失败，请反馈 H2。',
 INVALID:'本服暂时无法处理请求，请向服主反馈 S1。',
 REPLY:'未收到完整的登录结果，请稍后重试。若仍失败，请反馈 S2。',
 AUTH_DISABLED:'该账号已停用，请联系服主。',
 ACCOUNT_UNAVAILABLE:'该账号暂不可用，请核对登记账号或联系服主。',
 SESSION_EXPIRED:'助手已到期，请联系服主续期。续期后用原账号登录即可。',
 TRIAL_ENDED:'试用已结束，请用已登记的游戏账号登录。',
 SESSION_REQUIRED:'请重新登录助手。',
 UPDATE_REQUIRED:'安装包或服务器暂未就绪，请联系服主核对版本（H3）。',
 BAD_REQUEST:'请核对本服游戏账号。',
 RATE_LIMIT:'请求较多，请稍后再试。',TIMEOUT:'连接超时，请检查网络再试。',
 PROFILE:'请先导入本服连接配置。',TLS:'无法核实本服证书，请检查手机时间或联系服主。',
 LOCAL:'本机登录状态无法读取，请清除本机登录记录后重试。',
 BUSY:'正在核对，请稍候。',RESPONSE:'登录未完成，请点「检测连接」。如有问题，请反馈 S3。'
}
function configured(){try{return !!JSON.parse(bridge.storyConnection()).configured}catch{return false}}
function readView(){
 try{const r=JSON.parse(bridge.playerAuthView());if(r.ok&&r.data)return r.data}catch{}
 throw new Error('LOCAL')
}
function explain(e){return Object.hasOwnProperty.call(errors,e?.message)?errors[e.message]:errors.RESPONSE}
let serial=0,receipt=null
function request(action,payload={}){
 if(!configured())return Promise.reject(new Error('PROFILE'))
 if(receipt)return Promise.reject(new Error('BUSY'))
 return new Promise((resolve,reject)=>{
   const key='a-'+Date.now()+'-'+(++serial)
   const timer=setTimeout(()=>{
      if(receipt?.key!==key)return
      receipt=null
      try{bridge.cancelRequest(key)}catch{}
      reject(new Error('TIMEOUT'))
   },30000)
   receipt={key,resolve,reject,timer}
   try{bridge.playerAuthRequest(key,action,JSON.stringify(payload))}
   catch{clearTimeout(timer);receipt=null;reject(new Error('PROFILE'))}
 })
}
window.__nativePlayerAuthResponse=(id,ok,status,body)=>{
 if(!receipt||id!==receipt.key)return
 const {timer,resolve,reject}=receipt
 receipt=null;clearTimeout(timer)
 let r
 try{r=JSON.parse(body)}catch{}
 if(ok&&r?.ok===true&&r.data?.protocol==='catalogue-v1')resolve(r.data)
 else reject(new Error(r?.error?.code||(status===429?'RATE_LIMIT':'RESPONSE')))
}

const $=id=>document.getElementById(id)
let retry='',busy=false,connectionNotice=false,expired=false
function reveal(){
 $('startup').hidden=true
 $('form-page').hidden=false
}
function show(id,text='',bad=false){
 const node=$(id)
 node.textContent=text;node.hidden=!text;node.classList.toggle('warn',bad)
}
function lock(value){
 busy=value
 for(const id of ['clear','account','change','check','retry'])$(id).disabled=value
 $('clear').hidden=!$('account').value
 $('submit').disabled=value||!$('account').value.trim()
}
function offer(action,title){
 retry=action;$('retry').hidden=!action;$('retry').textContent=title||'重新连接'
}
function explainEnd(trial){
 expired=!trial;connectionNotice=false;show('feedback')
 $('rules').hidden=false
 $('headline').textContent=trial?'试用结束':'助手使用期已结束'
 $('submit').textContent=trial?'登录助手':'续期后重新登录'
 $('rules').textContent=trial?'账号首次登录时开始计时，可用 24 小时。':'续期后用原游戏账号重新登录。游戏存档和已开通的游戏内指令不受影响。'
 show('notice',trial?errors.TRIAL_ENDED:'请私聊服主，提供本服游戏账号申请续期。无需提供密码或验证码。',!trial)
 offer('')
}
async function perform(action){
 if(busy)return
 if(action==='reset'){
   try{if(!JSON.parse(bridge.playerAuthClear()).ok)throw new Error()
       show('notice','已清除本机登录记录，账号时长不变。');offer('')}
   catch{show('notice',errors.LOCAL,true)}
   return
 }
 if(action==='login'&&!$('account').value.trim())return
 const auto=action==='trial'||action==='status'
 lock(true);show('feedback')
 if(connectionNotice){show('notice');connectionNotice=false}
 show('state','连接中…')
 if(auto)show('notice','正在连接本服…')
 if(action==='login')$('submit').textContent='登录中…'
 try{
   await request(action,action==='login'?{account:$('account').value.trim()}:{})
   show('state','本服已连接')
   if(action==='info'){
     show('feedback',expired?'验证服务可用。续期后请重新登录。':'验证服务可用。请登录或重试上次操作。')
     return
   }
   show('feedback');$('account').value=''
   show('notice','正在进入助手…')
   try{
     if(bridge.resumeCommands()===false){
       reveal()
       show('notice','请重新连接确认当前状态。',true)
       offer('status','重新连接')
     }
   }catch{throw new Error('LOCAL')}
 }catch(e){
   reveal()
   show('state',['TRIAL_ENDED','ACCOUNT_UNAVAILABLE','SESSION_EXPIRED','SESSION_REQUIRED','BAD_REQUEST'].includes(e.message)?'本服已连接':'连接待核对')
   if(e.message==='TRIAL_ENDED'||e.message==='SESSION_EXPIRED'){explainEnd(e.message==='TRIAL_ENDED');return}
   if(e.message==='SESSION_REQUIRED'||e.message==='ACCOUNT_UNAVAILABLE'&&action==='status')offer('')
   if(auto&&!['SESSION_REQUIRED','ACCOUNT_UNAVAILABLE','UPDATE_REQUIRED'].includes(e.message))
     offer(action,action==='trial'?'重试免登录试用':'重新核对当前登录')
   if(action==='info'||action==='login')show('feedback',explain(e),true)
   else {connectionNotice=true;show('notice',explain(e),true)}
 }finally{
   if(action==='login')$('submit').textContent=expired?'续期后重新登录':'登录助手'
   lock(false)
 }
}
function inputChanged(){
 if(expired&&!busy&&$('account').value.trim()){
    expired=false;show('notice');$('headline').textContent='登录助手'
    $('submit').textContent='登录助手';$('rules').textContent='请使用本服登记的游戏账号。已到期的账号需联系服主续期。'
 }
 show('feedback');lock(busy)
}
$('account').addEventListener('input',inputChanged)
$('signin').addEventListener('submit',event=>{event.preventDefault();perform('login')})
$('clear').onclick=()=>{$('account').value='';inputChanged();$('account').focus()}
$('retry').onclick=()=>perform(retry)
$('check').onclick=()=>perform('info')
$('change').onclick=()=>{if(!busy)try{bridge.importStoryConnection()}catch{show('notice','无法打开配置文件。',true)}}
function start(){
 lock(false)
 if(!configured()){reveal();show('notice',errors.PROFILE,true);return}
 try{
   const v=readView(),reason=bridge.loginReason?.()||v.reason
   $('rules').hidden=!!v.canTrial||v.kind==='trial'
   if(v.hasSession&&reason==='switch'){
     offer('status',v.kind==='trial'?'返回试用':'返回当前账号')
     show('notice',v.kind==='trial'?'登录成功后开始计算账号时长，试用随之结束。':'填写另一个登记账号，登录后切换。')
   }else if(v.hasSession)return perform('status')
   else if(reason==='trial-ended'||reason==='expired')explainEnd(reason==='trial-ended')
   else if(reason==='unavailable')show('notice',errors.ACCOUNT_UNAVAILABLE,true)
   else if(v.canTrial)return perform('trial')
 }catch{show('notice',errors.LOCAL,true);offer('reset','清除本机登录记录')}
 reveal()
}
start()

})();
