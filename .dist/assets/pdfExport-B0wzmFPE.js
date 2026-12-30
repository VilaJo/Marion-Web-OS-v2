function s(n){return String(n||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function y(){return Array.from(document.querySelectorAll('style, link[rel="stylesheet"]')).map(r=>{if(r.tagName.toLowerCase()==="style")return r.outerHTML;const t=r.href;return t?`<link rel="stylesheet" href="${s(t)}" />`:""}).join(`
`)}async function f(n,r,t){var i;const e=window.open("","_blank","width=1200,height=900");if(!e)throw new Error("Popup blocked");const a=r.replace(/\.pdf$/i,""),d=typeof(t==null?void 0:t.pageMarginMm)=="number"?Math.max(0,t.pageMarginMm):10,m=t!=null&&t.landscape?"landscape":"portrait",u=y();e.document.open(),e.document.write(`<!doctype html>
<html lang="fr" class="portal">
  <head>
    <meta charset="utf-8" />
    <title>${s(a)}</title>
    ${u}
    <style>
      @page { size: A4 ${m}; margin: ${d}mm; }
      html, body { background: #fff; }
      body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      ${(t==null?void 0:t.extraCss)||""}
    </style>
  </head>
  <body>${n}</body>
</html>`),e.document.close(),await new Promise(l=>{const o=()=>l();if(e.document.readyState==="complete"){o();return}e.addEventListener("load",()=>o(),{once:!0}),setTimeout(o,800)}),await Promise.race([(i=e.document.fonts)==null?void 0:i.ready,new Promise(l=>setTimeout(l,4e3))]),e.focus(),e.print();const c=()=>{try{e.close()}catch{}};e.onafterprint=c,setTimeout(c,5e3)}async function h(n,r,t){const e=n.cloneNode(!0);e.classList.remove("hidden"),e.style.display="block",e.querySelectorAll(".hidden").forEach(a=>a.classList.remove("hidden")),e.querySelectorAll("[style]").forEach(a=>{a.style.display==="none"&&(a.style.display="block")}),await f(e.outerHTML,r,t)}export{h as p};
