/* Additive integration: loaded before the existing search script. */
const OLD_SITE = (() => {
 const D=window.OLD_SITE_DATA, choices={...D.defaults};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const records=()=>D.records.filter(r=>r.edition_id===choices[r.article_id]);
 const register=(allowed,pdfs,pages)=>{for(const [s,p] of Object.entries(D.sections)){const key='Old JKRowling.com — '+s;allowed.add(key);if(typeof SOURCE_NAME_LOOKUP!=='undefined'&&typeof canonicalSourceKey==='function')SOURCE_NAME_LOOKUP.set(canonicalSourceKey(key),key);pdfs[key]=D.pdf;if(pages)pages[key]=p;}};
 const same=(a,b)=>!!a&&!!b&&(!a.old_site&&!b.old_site||a.old_site&&b.old_site&&a.edition_id===b.edition_id);
 const render=(r,q,exact,match)=>{
   const text=String(r.text_content).split(/\n+/).filter(x=>x.trim()).map(x=>'<p class="archive-message">'+applyHighlighting(x,q,exact,match)+'</p>').join('');
   const link='old-website/Old_Website_Search.html?work='+encodeURIComponent(r.article_id);
   const source=(r.source_urls||[]).filter(x=>/^https?:\/\//i.test(x)).map(x=>`<a href="${esc(x)}" target="_blank" rel="noopener noreferrer">Archived original ↗</a>`).join(' · ');
   const notes=(r.old_notes||[]).map(n=>typeof n==='string'?`<p>${esc(n)}</p>`:`<details><summary>${esc(n.label)}</summary><p>Selected: ${esc(n.here||'[absent]')}</p><p>Alternate: ${esc(n.other||'[absent]')}</p></details>`).join('');
   const meta=[r.publication_date,r.attribution].filter(Boolean).map(esc).join(' · ');
   return `<div class="archive-record">${text}<div class="old-site-note"><p>${meta} · <a href="${link}" target="_blank" rel="noopener noreferrer">Read entry ↗</a>${source?' · '+source:''}${r.old_compare?` · <a href="${link}&compare=1" target="_blank" rel="noopener noreferrer">Compare witnesses ↗</a>`:''}</p>${notes}</div></div>`;
 };
 function bind(change){for(const el of document.querySelectorAll('[data-old-version]'))el.addEventListener('change',()=>{choices[el.dataset.oldVersion]=el.value;change();});}
 return {records,register,same,render,bind};
})();
