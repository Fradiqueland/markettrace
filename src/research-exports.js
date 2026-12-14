import {escapeHtml as e} from './domain.js?v=3.0.0';
import {phrase,languageInfo} from './localization.js?v=3.0.0';

// Text fields remain quoted; guard spreadsheet formula execution. JSON is the
// authoritative export for exact numeric strings and independently bound data.
export function evidenceCSV(columns,rows){
 const cell=value=>{let s=String(value??'');if(/^[\s\u0000-\u001f]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 return '\uFEFF'+[columns,...rows].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}

export function evidenceHTML(report,{title='MarketTrace',lang='en',sections=[]}={}){
 const pt=lang==='pt';
 return `<!doctype html><html lang="${languageInfo(lang).locale}" dir="${languageInfo(lang).dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${e(title)}</title><style>body{font:15px/1.6 system-ui,sans-serif;color:#172b29;background:#fff;max-width:1100px;margin:auto;padding:32px}h1,h2{line-height:1.2}table{border-collapse:collapse;width:100%;font-size:12px}th,td{text-align:start;vertical-align:top;padding:10px;border-bottom:1px solid #ccd9d5;overflow-wrap:anywhere}th{background:#edf5f1}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px}code{overflow-wrap:anywhere;direction:ltr;unicode-bidi:isolate}pre{direction:ltr;unicode-bidi:isolate}section{margin:28px 0}.note{color:#52635e}@page{size:A4 landscape;margin:12mm}@media print{body{padding:0;max-width:none}tr{break-inside:avoid}thead{display:table-header-group}details{display:block}details pre{font-size:8px}}</style></head><body><p>MarketTrace · 3.0.0</p><h1>${e(title)}</h1><p>${e(report.generatedAt??'')} · UTC</p><p class="note">${pt?'Usa Imprimir no navegador para guardar em PDF. O hash identifica o conteúdo; não autentica a fonte.':'Use your browser’s Print command to save as PDF. The hash identifies content; it does not authenticate the source.'}</p><p>SHA-256: <code>${e(report.bindingHash??'')}</code></p>${sections.map(s=>`<section><h2>${e(phrase(lang,s.title))}</h2>${s.text?`<p>${e(phrase(lang,s.text))}</p>`:''}${s.columns?`<table><thead><tr>${s.columns.map(c=>`<th>${e(phrase(lang,c))}</th>`).join('')}</tr></thead><tbody>${s.rows.map(row=>`<tr>${row.map(c=>`<td>${e(c??'—')}</td>`).join('')}</tr>`).join('')}</tbody></table>`:''}</section>`).join('')}<section><h2>${pt?'Limitações':'Limitations'}</h2><ul>${(report.limitations??[]).map(s=>`<li>${e(s)}</li>`).join('')}</ul></section><details><summary>${pt?'Evidência completa em JSON':'Complete JSON evidence'}</summary><pre>${e(JSON.stringify(report,null,2))}</pre></details></body></html>`;
}
