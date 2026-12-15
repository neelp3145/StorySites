/**
 * Rewire the Drop #contact form without changing its layout.
 * The browser posts to Netlify Forms so the existing email notification
 * fires, and also saves the inquiry on the portal backend. The portal
 * host is used first so a later Drop upload cannot take the API down.
 */

export function patchDropContactForm(html) {
  const marker = "const form=byId('story-form'),feedback=byId('form-feedback');";
  if (!html.includes(marker)) {
    console.warn(
      "Warning: story-form submit handler not found; leaving index.html submit JS unchanged.",
    );
    return html;
  }

  const replacement = `const form=byId('story-form'),feedback=byId('form-feedback');
form.addEventListener('submit',async function(e){e.preventDefault();feedback.className='feedback';feedback.textContent='';if(!form.reportValidity())return;const button=byId('submit-btn');if(location.protocol==='file:'){feedback.className='feedback bad show';feedback.textContent='This file is being opened locally. Deploy to Netlify to test submissions.';return}button.disabled=true;button.firstElementChild.textContent='Sending…';try{const data=new FormData(form);if(!data.get('form-name'))data.set('form-name','storysite-inquiries');const payload={full_name:String(data.get('full_name')||'').trim(),email:String(data.get('email')||'').trim(),phone:String(data.get('phone')||'').trim()||null,request_type:String(data.get('request_type')||'').trim(),service_type:String(data.get('service_type')||'').trim(),hosting_preference:String(data.get('hosting_preference')||'').trim()||null,project_details:String(data.get('project_details')||'').trim(),contact_consent:data.get('contact_consent')==='yes',terms_acknowledged:data.get('terms_acknowledged')==='yes',terms_version:String(data.get('terms_version')||''),quote_displayed:String(data.get('quote_displayed')||'')||null,'bot-field':String(data.get('bot-field')||'')};const bases=['https://portal-experiment.netlify.app',''];let saved=false;let lastError='';for(const base of bases){try{const response=await fetch(base+'/api/inquiries',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(payload)});const body=await response.json().catch(function(){return{}});if(response.ok&&body.ok!==false){saved=true;break}lastError=body.message||('HTTP '+response.status)}catch(err){lastError=(err&&err.message)||'Network error'}}if(!saved){const formBody=new URLSearchParams(data);const mailed=await fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:formBody.toString()});if(!mailed.ok)throw Error(lastError||'Your request could not be confirmed. Please try again.')}form.reset();location.assign('/storysite-request-confirmed/');}catch(err){feedback.className='feedback bad show';feedback.textContent=(err&&err.message)?err.message:'Your request could not be confirmed. Please try again.';}finally{button.disabled=false;button.firstElementChild.textContent='Send my request'}});
window.addEventListener('pageshow',function(){const button=byId('submit-btn');button.disabled=false;button.firstElementChild.textContent='Send my request'});`;

  const start = html.indexOf(marker);
  const nextBlock = html.indexOf(
    "// Opening an example never navigates the host page",
    start,
  );
  if (start < 0 || nextBlock < 0) {
    console.warn(
      "Warning: could not locate full story-form listener; leaving submit JS unchanged.",
    );
    return html;
  }

  return html.slice(0, start) + replacement + "\n\n" + html.slice(nextBlock);
}
