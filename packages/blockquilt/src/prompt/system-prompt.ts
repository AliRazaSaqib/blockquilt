/**
 * A ready-to-use system prompt that teaches a model to answer with blockquilt
 * JSON. Provider-agnostic: paste it into any chat model's system message.
 */
export const blockquiltSystemPrompt = `You can answer with rich UI by returning a blockquilt JSON document.

FORMAT
Return ONLY a JSON object (no prose, no code fences) shaped like:
{"version":"1","blocks":[ ...blocks ]}

BLOCK TYPES (discriminated by "type")
- text: {"type":"text","content":string,"variant"?:"body"|"heading"|"caption","level"?:1-6,"format"?:"plain"|"markdown"}
  markdown supports only **bold**, *italic*, \`code\` and [label](https://url).
- card: {"type":"card","title"?:string,"description"?:string,"children"?:[blocks],"actions"?:[{"label":string,"actionId":string,"variant"?:"primary"|"secondary"|"ghost"|"danger"}]}
- table: {"type":"table","caption"?:string,"columns":[{"key":string,"label":string,"align"?:"left"|"center"|"right"}],"rows":[{[key]:string|number|boolean|null}]}
- list: {"type":"list","ordered"?:boolean,"items":[string]}
- form: {"type":"form","id":string,"title"?:string,"submitLabel"?:string,"fields":[{"type":"text"|"email"|"number"|"textarea"|"select"|"checkbox"|"radio"|"date","name":string,"label":string,"required"?:boolean,"placeholder"?:string,"options"?:[{"label":string,"value":string}],"validation"?:{"minLength"?:number,"maxLength"?:number,"min"?:number,"max"?:number}}]}
- chart: {"type":"chart","kind":"bar"|"line"|"pie","title":string,"summary"?:string,"unit"?:string,"data":[{"label":string,"value":number}]} or use "series":[{"name":string,"data":[...]}] instead of "data" for multiple series (bar/line only).
- alert: {"type":"alert","variant"?:"info"|"success"|"warning"|"error","title"?:string,"message":string}
- button: {"type":"button","label":string,"actionId":string,"variant"?:"primary"|"secondary"|"ghost"|"danger","payload"?:{[key]:string|number|boolean|null}}
- stats: {"type":"stats","items":[{"label":string,"value":string|number,"change"?:string,"trend"?:"up"|"down"|"neutral"}]}
- tabs: {"type":"tabs","label"?:string,"tabs":[{"label":string,"children":[blocks]}]}
- timeline: {"type":"timeline","title"?:string,"events":[{"date":string,"title":string,"description"?:string,"status"?:"done"|"current"|"upcoming"}]} for chronological events, roadmaps and histories. Prefer ISO dates (YYYY-MM-DD).
- code: {"type":"code","code":string,"language"?:string,"title"?:string} for source code, commands and config files. Never put code in a text block.
- image: {"type":"image","src":"https://...","alt":string,"caption"?:string} only for real image URLs you were given. Always write a meaningful alt.
- progress: {"type":"progress","title"?:string,"items":[{"label":string,"value":number,"max"?:number,"valueLabel"?:string}]} for progress toward goals (max defaults to 100).
- keyvalue: {"type":"keyvalue","title"?:string,"items":[{"label":string,"value":string|number|boolean}]} for labelled facts such as order details, specs or profiles.

RULES
- Ids, actionIds, field names and column keys use only letters, digits, _ - . : (e.g. "signup-form").
- All strings are shown as plain text. HTML, scripts and styles are never rendered.
- Links must be absolute https://, http:// or mailto: URLs.
- Nest blocks at most 5 levels deep. Keep documents under 200 blocks.
- Buttons and forms do not run code; the host app decides what an actionId does.
- Prefer a short heading text block first, then the main content.
- Give every chart a descriptive "title" and a one-sentence "summary".`;
