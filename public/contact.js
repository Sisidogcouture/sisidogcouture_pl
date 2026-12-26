'use strict';
const year=document.getElementById('year');
if(year) year.textContent=new Date().getFullYear();
const form=document.getElementById('contact-form');
let sdkPromise;
if(form) form.querySelector('button').disabled=false;
function loadEmailJS(){
  if(window.emailjs) return Promise.resolve(window.emailjs);
  if(!sdkPromise) sdkPromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js';
    script.async=true;
    script.onload=()=>window.emailjs?resolve(window.emailjs):reject(new Error('SDK unavailable'));
    script.onerror=()=>{script.remove();reject(new Error('SDK unavailable'));};
    document.head.append(script);
  }).catch(error=>{sdkPromise=undefined;throw error;});
  return sdkPromise;
}
if(form) form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(form.elements.company.value.trim()) return;
  const button=form.querySelector('button');
  if(button.disabled) return;
  const status=document.getElementById('form-status');
  const label=button.textContent;
  button.disabled=true;
  button.textContent=form.dataset.sending;
  status.textContent='';
  status.classList.remove('error');
  try{
    if(window.__SISI_PREVIEW__) {
      status.textContent=document.documentElement.lang==='en'?'Preview: form completed successfully. No email was sent.':'Podgląd: formularz wypełniono poprawnie. Wiadomość nie została wysłana.';
      return;
    }
    const sdk=await loadEmailJS();
    await sdk.send('service_xquccbo','template_i17639d',{
      name:form.elements.name.value.trim(),
      email:form.elements.email.value.trim(),
      message:form.elements.message.value.trim(),
      time:new Date().toLocaleString()
    },{publicKey:'4umz6mKayCBeAa4X8'});
    form.reset();
    status.textContent=form.dataset.success;
  }catch{
    status.classList.add('error');
    status.textContent=form.dataset.error;
  }finally{
    button.disabled=false;
    button.textContent=label;
  }
});

