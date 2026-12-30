function s(r){return String(r||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function y(){return Array.from(document.querySelectorAll('style, link[rel="stylesheet"]')).map(n=>{if(n.tagName.toLowerCase()==="style")return n.outerHTML;const t=n.href;return t?`<link rel="stylesheet" href="${s(t)}" />`:""}).join(`
`)}async function f(r,n,t){var c;const e=window.open("","_blank","width=1200,height=900");if(!e)throw new Error("Popup blocked");const l=n.replace(/\.pdf$/i,""),d=typeof(t==null?void 0:t.pageMarginMm)=="number"?Math.max(0,t.pageMarginMm):10,m=t!=null&&t.landscape?"landscape":"portrait",u=y();e.document.open(),e.document.write(`<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <title>${s(l)}</title>
    ${u}
    <style>
      @page { size: A4 ${m}; margin: ${d}mm; }
      html, body { background: #fff; }
      body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      ${(t==null?void 0:t.extraCss)||""}
    </style>
  </head>
  <body>${r}</body>
</html>`),e.document.close(),await new Promise(a=>{const o=()=>a();if(e.document.readyState==="complete"){o();return}e.addEventListener("load",()=>o(),{once:!0}),setTimeout(o,800)}),await Promise.race([(c=e.document.fonts)==null?void 0:c.ready,new Promise(a=>setTimeout(a,4e3))]),e.focus(),e.print();const i=()=>{try{e.close()}catch{}};e.onafterprint=i,setTimeout(i,5e3)}async function h(r,n,t){const e=r.cloneNode(!0);e.classList.remove("hidden"),(!e.style.display||e.style.display==="none")&&(e.style.display="block"),e.querySelectorAll(".hidden").forEach(l=>l.classList.remove("hidden")),e.querySelectorAll("[style]").forEach(l=>{l.style.display==="none"&&(l.style.display="block")}),await f(e.outerHTML,n,t)}export{h as p};
