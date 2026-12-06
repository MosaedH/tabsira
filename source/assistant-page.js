/*
  صفحة «المساعد العمالي» في تبصرة — مرجع للقراءة، مُستخرج من index.html.
  المساعد الآن ذكاء اصطناعي: خانة كتابة حرّة ترسل السؤال إلى /.netlify/functions/assistant
  (دالة Netlify تخفي مفتاح Gemini وتؤرّض الإجابة على نصوص النظام). وعند تعذّر الوصول يرجع
  تلقائيًا إلى بنك الأسئلة عبر matchBank. بنك الأسئلة (WN) يبقى اقتراحات سريعة + احتياطيًا.
  أسماء من نفس الباندل: b=jsx، ie=React، WN=بنك الأسئلة، No=مولّد المعرّفات، ji/Ti=المواد وروابطها،
  jo/is=أيقونة المساعد والتنبيه، lV=خطوات التحليل، wN=الترحيب، Bo=أيقونة الإرسال.
  أي تعديل هنا يجب نقله إلى index.html في موضع fV.
*/
const qaTopics={"deduction-delay":"الأجور","unpaid-wage":"الأجور","iqama-fees":"الأجور","leave-refusal":"الإجازات","annual-leave-days":"الإجازات","overtime":"ساعات العمل","probation":"فترة التجربة","eos-resignation":"المستحقات","termination-no-notice":"إنهاء العلاقة","notice-period":"إنهاء العلاقة","resignation-unlimited":"إنهاء العلاقة","contract-missing-data":"العقد","contract-types":"العقد","contract-conversion":"العقد"},qaTopicOrder=["العقد","الأجور","ساعات العمل","الإجازات","فترة التجربة","إنهاء العلاقة","المستحقات"];

function fV({go:e}){
  const[msgs,setMsgs]=ie.useState([{id:"w",role:"bot",kind:"text",text:wN}]),
    [busy,setBusy]=ie.useState(!1),
    [step,setStep]=ie.useState(0),
    [copied,setCopied]=ie.useState(null),
    [asked,setAsked]=ie.useState([]),
    [bankOpen,setBankOpen]=ie.useState(!1),
    boxRef=ie.useRef(null);
  const[input,setInput]=ie.useState("");
  ie.useEffect(()=>{const el=boxRef.current;el&&(el.scrollTop=el.scrollHeight)},[msgs,busy]);
  const push=m=>setMsgs(c=>[...c,m]),
    wait=ms=>new Promise(r=>setTimeout(r,ms)),
    ask=async qa=>{
      if(busy)return;
      setAsked(a=>a.indexOf(qa.id)>-1?a:[...a,qa.id]);
      push({id:No(),role:"user",text:qa.q});
      setBusy(!0),setStep(0);
      await wait(340),setStep(1);
      await wait(340),setStep(2);
      await wait(280);
      setBusy(!1);
      push(qa.clarify?{id:No(),role:"bot",kind:"clarify",qa}:{id:No(),role:"bot",kind:"answer",qa});
    },
    choose=(qa,opt,cid)=>{
      if(busy)return;
      setMsgs(c=>c.map(m=>m.id===cid?{...m,chosen:opt.then}:m));
      push({id:No(),role:"user",text:opt.label});
      push({id:No(),role:"bot",kind:"answer",qa,note:uV[opt.then]});
    },
    reset=()=>{setMsgs([{id:"w",role:"bot",kind:"text",text:wN}]),setBusy(!1),setCopied(null),setAsked([])},
    copy=async(id,qa,note)=>{await QN(cV(qa,note))&&(setCopied(id),setTimeout(()=>setCopied(null),1800))},
    last=[...msgs].reverse().find(m=>m.role==="bot"&&m.kind==="answer"),
    groups=qaTopicOrder.map(t=>({topic:t,items:WN.filter(q=>qaTopics[q.id]===t)})).filter(g=>g.items.length);

  const matchBank=q=>{let best=null,bs=0;for(const e of WN){let s=0;for(const k of(e.keys||[]))if(q.indexOf(k)>-1)s++;if(s>bs){bs=s;best=e}}return bs>0?best:null};
  const sendFree=async()=>{
    const q=input.trim();
    if(busy||q.length<3)return;
    const hist=msgs.filter(M=>M.id!=="w"&&(M.role==="user"||M.kind==="answer"||M.kind==="ask"||M.kind==="text")).map(M=>({role:M.role==="user"?"user":"bot",text:M.role==="user"?M.text:(M.kind==="answer"?(((M.qa&&M.qa.short)||"")+(M.qa&&M.qa.followQuestions&&M.qa.followQuestions.length?" | أسئلة التدقيق التي طرحتُها: "+M.qa.followQuestions.join(" | "):"")):M.kind==="ask"?((M.clarify||"")+" "+((M.questions||[]).join(" | "))):(M.text||""))}));
    hist.push({role:"user",text:q});
    setInput("");
    push({id:No(),role:"user",text:q});
    setBusy(!0),setStep(0);
    await wait(300),setStep(1);await wait(300),setStep(2);
    try{
      const _EP=(location.hostname.includes("netlify")?"/.netlify/functions/assistant":"/api/assistant");
      const _go=async()=>{const _ac=new AbortController();const _to=setTimeout(()=>_ac.abort(),60000);try{return await fetch(_EP,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:hist}),signal:_ac.signal});}finally{clearTimeout(_to);}};
      let res=null,_abp=!1;
      try{res=await _go();}catch(_e){_abp=!!(_e&&_e.name==="AbortError");}
      if(!_abp&&(!res||res.status>=500)){await wait(1500);try{res=await _go();}catch(_e){_abp=!!(_e&&_e.name==="AbortError");}}
      if(res&&res.status===429){setBusy(!1);let _m="طلبات كثيرة في وقت قصير. انتظر دقيقة ثم أعد المحاولة.";try{const _j=await res.json();if(_j&&(_j.error||_j.reason))_m=_j.error||_j.reason;}catch(_){}push({id:No(),role:"bot",kind:"text",text:_m});return;}
      if(!res||!res.ok)throw new Error("http "+(res?res.status:"net"));
      const d=await res.json();
      setBusy(!1);
      if(d&&d.status==="need_info"){push({id:No(),role:"bot",kind:"ask",clarify:d.clarify||"",questions:Array.isArray(d.questions)?d.questions:[]});}
      else if(d&&d.short){push({id:No(),role:"bot",kind:"answer",qa:{q,short:d.short,explain:d.explain||"",articles:Array.isArray(d.articles)?d.articles:[],steps:Array.isArray(d.steps)?d.steps:[],quotes:Array.isArray(d.quotes)?d.quotes:[],issue:d.issue||"",rule:d.rule||"",followClarify:d.clarify||"",followQuestions:Array.isArray(d.questions)?d.questions:[]}});}
      else throw new Error("empty");
    }catch(err){
      setBusy(!1);
      const mm=matchBank(q);
      if(mm)push({id:No(),role:"bot",kind:"answer",qa:mm,note:"تعذّر الوصول إلى المساعد الذكي الآن، وهذه أقرب إجابة من بنك الأسئلة المعتمد."});
      else push({id:No(),role:"bot",kind:"text",text:"تعذّر الوصول إلى المساعد الذكي الآن. جرّب سؤالًا من بنك الأسئلة بالأسفل، أو أعد المحاولة بعد قليل."});
    }
  };
  return b.jsxs("div",{className:"mx-auto w-full max-w-4xl px-4 pb-10 pt-6 sm:px-6",children:[
    b.jsxs("header",{className:"flex flex-wrap items-end justify-between gap-4",children:[
      b.jsxs("div",{className:"max-w-xl",children:[
        b.jsxs("div",{className:"flex items-center gap-2 text-xs font-semibold text-accent",children:[b.jsx("span",{className:"inline-block h-px w-6 bg-gold"}),"المساعد العمالي الذكي"]}),
        b.jsx("h1",{className:"mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl",children:"اسأل تبصرة."}),
        b.jsx("p",{className:"mt-2 text-[13px] leading-[1.85] text-muted-foreground",children:"اكتب سؤالك العمالي ليجيبك المساعد الذكي وفق نظام العمل السعودي مع ذكر المادة، أو اختر من بنك الأسئلة الجاهزة أسفل المحادثة."})
      ]}),
      b.jsxs("button",{onClick:reset,className:"inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground",children:[b.jsx(d0,{className:"size-3.5"}),"محادثة جديدة"]})
    ]}),
    b.jsxs("div",{className:"tb-card mt-6 flex flex-col overflow-hidden rounded-2xl border border-border bg-card",children:[
      b.jsxs("div",{className:"flex items-center gap-2.5 border-b border-border bg-muted/30 px-4 py-3",children:[
        b.jsx(jo,{className:"size-7"}),
        b.jsxs("div",{className:"leading-tight",children:[
          b.jsx("div",{className:"text-[12.5px] font-semibold text-foreground",children:"مساعد تبصرة"}),
          b.jsx("div",{className:"text-[10.5px] text-muted-foreground",children:"نظام العمل السعودي ولائحته التنفيذية"})
        ]}),
        b.jsxs("span",{className:"ms-auto inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-semibold text-accent",children:[b.jsx("span",{className:"size-1.5 rounded-full bg-accent"}),"متصل"]})
      ]}),
      b.jsxs("div",{ref:boxRef,className:"flex-1 space-y-4 overflow-y-auto px-4 py-5",children:[
        msgs.map(E=>{
          if(E.role==="user")return b.jsx("div",{className:"flex justify-start",children:b.jsx("div",{className:"max-w-[85%] rounded-2xl rounded-ss-md bg-primary px-4 py-2.5 text-[12.5px] leading-[1.85] text-primary-foreground",children:E.text})},E.id);
          if(E.kind==="text")return b.jsxs("div",{className:"flex justify-end gap-2",children:[b.jsx(jo,{className:"mt-0.5 size-6 shrink-0"}),b.jsx("div",{className:"max-w-[85%] rounded-2xl rounded-se-md border border-border bg-muted/40 px-4 py-3 text-[12.5px] leading-[1.9] text-foreground/90",children:E.text})]},E.id);if(E.kind==="ask")return b.jsxs("div",{className:"flex justify-end gap-2",children:[b.jsx(jo,{className:"mt-0.5 size-6 shrink-0"}),b.jsxs("div",{className:"max-w-[88%] rounded-2xl rounded-se-md border border-gold/40 bg-gold/8 px-4 py-3",children:[b.jsx("p",{className:"text-[12.5px] font-semibold leading-[1.9] text-foreground",children:E.clarify||"أحتاج بعض التفاصيل لأجيبك بدقّة:"}),b.jsx("ul",{className:"mt-2 space-y-1.5",children:(E.questions||[]).map((Q,qi)=>b.jsxs("li",{className:"flex gap-2 text-[12.5px] leading-[1.85] text-foreground/90",children:[b.jsx("span",{className:"mt-0.5 text-gold",children:"•"}),Q]},qi))}),b.jsx("p",{className:"mt-2 text-[11px] text-muted-foreground",children:"اكتب التفاصيل في الأسفل ليُكمل المساعد."})]})]},E.id);
          if(E.kind==="clarify")return b.jsxs("div",{className:"flex justify-end gap-2",children:[
            b.jsx(jo,{className:"mt-0.5 size-6 shrink-0"}),
            b.jsxs("div",{className:"max-w-[88%] rounded-2xl rounded-se-md border border-border bg-muted/40 px-4 py-3",children:[
              b.jsx("p",{className:"text-[12.5px] leading-[1.9] text-foreground/90",children:E.qa.clarify.question}),
              b.jsx("div",{className:"mt-2.5 flex flex-wrap gap-2",children:E.qa.clarify.options.map(A=>b.jsx("button",{
                onClick:()=>choose(E.qa,A,E.id),
                disabled:!!E.chosen,
                className:$e("rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition-colors",E.chosen===A.then?"border-accent bg-accent text-white":E.chosen?"border-border bg-card text-muted-foreground opacity-50":"border-accent/40 bg-accent/5 text-accent hover:bg-accent/10"),
                children:A.label
              },A.then))})
            ]})
          ]},E.id);
          const C=E.qa;
          return b.jsxs("div",{className:"flex justify-end gap-2",children:[
            b.jsx(jo,{className:"mt-0.5 size-6 shrink-0"}),
            b.jsxs("div",{className:"w-full max-w-[92%] overflow-hidden rounded-2xl rounded-se-md border border-border bg-card",children:[
              b.jsxs("div",{className:"border-b border-border/70 bg-accent/[0.05] px-4 py-3",children:[
                b.jsxs("div",{className:"flex items-center gap-1.5 text-[10px] font-bold text-accent",children:[b.jsx(Bo,{className:"size-3"}),C.issue?"المسألة":"الإجابة المختصرة"]}),
                b.jsx("p",{className:"mt-1 text-[13px] font-semibold leading-[1.85] text-foreground",children:C.issue||C.short})
              ]}),
              b.jsxs("div",{className:"space-y-3.5 px-4 py-3.5",children:[
                b.jsxs("div",{children:[
                  C.issue&&C.rule&&b.jsxs("div",{className:"mb-3.5",children:[b.jsx("div",{className:"text-[10px] font-bold text-muted-foreground",children:"النظام"}),b.jsx("p",{className:"mt-1 text-[12.5px] leading-[1.95] text-foreground/90",children:C.rule})]}),C.issue&&C.quotes&&C.quotes.length>0&&b.jsx("div",{className:"mb-3.5 space-y-2",children:C.quotes.map((Q,qi)=>b.jsxs("div",{className:"rounded-lg border-r-2 border-accent/50 bg-accent/[0.04] px-3 py-2",children:[b.jsx("p",{className:"text-[12px] leading-[1.9] text-foreground/90",children:Q.text}),b.jsxs("div",{className:"mt-1 text-[10px] font-semibold text-accent",children:["— المادة ",Q.articleNo,Q.title?" — "+Q.title:""]})]},qi))}),b.jsx("div",{className:"text-[10px] font-bold text-muted-foreground",children:C.issue?"التحليل":"الشرح النظامي"}),
                  b.jsx("p",{className:"mt-1 text-[12.5px] leading-[1.95] text-foreground/90",children:C.explain}),C.issue&&C.short&&b.jsxs("div",{className:"mt-3.5 rounded-lg border border-accent/30 bg-accent/[0.05] px-3 py-2.5",children:[b.jsx("div",{className:"text-[10px] font-bold text-accent",children:"الاستنتاج"}),b.jsx("p",{className:"mt-1 text-[12.5px] font-semibold leading-[1.9] text-foreground",children:C.short})]})
                ]}),!C.issue&&C.quotes&&C.quotes.length>0&&b.jsxs("div",{children:[b.jsx("div",{className:"text-[10px] font-bold text-muted-foreground",children:"النص النظامي المُقتبَس"}),b.jsx("div",{className:"mt-1.5 space-y-2",children:C.quotes.map((Q,qi)=>b.jsxs("div",{className:"rounded-lg border-r-2 border-accent/50 bg-accent/[0.04] px-3 py-2",children:[b.jsx("p",{className:"text-[12px] leading-[1.9] text-foreground/90",children:Q.text}),b.jsxs("div",{className:"mt-1 text-[10px] font-semibold text-accent",children:["— المادة ",Q.articleNo,Q.title?" — "+Q.title:""]})]},qi))})]}),
                E.note&&b.jsx("div",{className:"rounded-lg border border-gold/40 bg-gold/8 px-3 py-2",children:b.jsx("p",{className:"text-[11.5px] leading-[1.85] text-foreground/85",children:E.note})}),
                b.jsxs("div",{children:[
                  b.jsx("div",{className:"text-[10px] font-bold text-muted-foreground",children:"المادة النظامية"}),
                  b.jsx("div",{className:"mt-1.5 flex flex-wrap gap-1.5",children:C.articles.map(A=>{
                    const N=ji(A);
                    return N?b.jsxs("a",{href:Ti[N.source].url,target:"_blank",rel:"noreferrer",className:"inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-1 text-[10.5px] font-medium text-foreground transition-colors hover:border-accent/50 hover:text-accent",children:[b.jsx(Uf,{className:"size-2.5"}),"المادة ",A," — ",N.title]},A):null
                  })})
                ]}),
                b.jsxs("div",{children:[
                  b.jsx("div",{className:"text-[10px] font-bold text-muted-foreground",children:"الإجراء العملي المقترح"}),
                  b.jsx("ol",{className:"mt-1.5 space-y-1.5",children:C.steps.map((A,N)=>b.jsxs("li",{className:"flex gap-2 text-[12px] leading-[1.85] text-foreground/85",children:[b.jsx("span",{className:"num mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-mist text-[9px] font-bold text-foreground/70",children:N+1}),A]},N))})
                ]}),
                C.followQuestions&&C.followQuestions.length>0&&b.jsxs("div",{className:"rounded-lg border border-gold/40 bg-gold/8 px-3 py-2.5",children:[b.jsx("p",{className:"text-[12px] font-semibold leading-[1.85] text-foreground",children:C.followClarify||"لتدقيق الإجابة على حالتك، أحتاج بعض التفاصيل:"}),b.jsx("ul",{className:"mt-1.5 space-y-1",children:C.followQuestions.map((Q,qi)=>b.jsxs("li",{className:"flex gap-2 text-[12px] leading-[1.85] text-foreground/90",children:[b.jsx("span",{className:"mt-0.5 text-gold",children:"•"}),Q]},qi))}),b.jsx("p",{className:"mt-1.5 text-[11px] text-muted-foreground",children:"اكتب التفاصيل في الأسفل ليُدقّق المساعد إجابته."})]}),b.jsxs("div",{className:"flex flex-wrap items-center gap-2 border-t border-border/70 pt-3",children:[
                  b.jsxs("a",{href:Ti[ji(C.articles[0])?.source??"law"].url,target:"_blank",rel:"noreferrer",className:"inline-flex items-center gap-1 text-[10.5px] font-semibold text-accent hover:underline",children:["المصدر الرسمي",b.jsx(c0,{className:"size-3"})]}),
                  b.jsxs("button",{onClick:()=>void copy(E.id,C,E.note),className:"inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[10.5px] font-medium text-muted-foreground transition-colors hover:text-foreground",children:[copied===E.id?b.jsx(Ai,{className:"size-3"}):b.jsx(CN,{className:"size-3"}),copied===E.id?"نُسخت":"نسخ الإجابة"]}),
                  C.service==="calculator"&&b.jsxs("button",{onClick:()=>e("calculator"),className:"inline-flex items-center gap-1 rounded-md border border-accent/40 bg-accent/5 px-2 py-1 text-[10.5px] font-semibold text-accent",children:[b.jsx(as,{className:"size-3"}),"احسبها في الحاسبة"]}),
                  C.service==="scanner"&&b.jsxs("button",{onClick:()=>e("scanner"),className:"inline-flex items-center gap-1 rounded-md border border-accent/40 bg-accent/5 px-2 py-1 text-[10.5px] font-semibold text-accent",children:[b.jsx(f0,{className:"size-3"}),"افحص عقدك"]})
                ]})
              ]})
            ]})
          ]},E.id)
        }),
        busy&&b.jsxs("div",{className:"flex justify-end gap-2",children:[
          b.jsx(jo,{className:"mt-0.5 size-6 shrink-0"}),
          b.jsxs("div",{className:"rounded-2xl rounded-se-md border border-border bg-muted/40 px-4 py-3",children:[
            b.jsxs("div",{className:"flex items-center gap-2 text-[11.5px] text-muted-foreground",children:[b.jsx(zo,{className:"size-3.5 animate-spin text-accent"}),lV[step]]}),
            b.jsx("div",{className:"mt-2 flex gap-1",children:[0,1,2].map(E=>b.jsx("span",{className:"size-1.5 animate-pulse rounded-full bg-accent/50",style:{animationDelay:`${E*160}ms`}},E))})
          ]})
        ]}),
      ]}),
      b.jsxs("div",{className:"shrink-0 border-t border-border bg-card px-4 py-3",children:[
  b.jsxs("div",{className:"flex items-end gap-2",children:[
    b.jsx("textarea",{value:input,onChange:G=>setInput(G.target.value),onKeyDown:G=>{if(G.key==="Enter"&&!G.shiftKey){G.preventDefault();sendFree()}},rows:1,placeholder:"اكتب سؤالك العمالي… مثال: متى يتحول عقدي إلى غير محدد المدة؟",className:"min-h-[42px] max-h-28 flex-1 resize-y rounded-xl border border-input bg-background px-3.5 py-2.5 text-[12.5px] leading-[1.8] text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-accent/60 focus:ring-2 focus:ring-accent/15"}),
    b.jsxs("button",{onClick:()=>void sendFree(),disabled:busy||!input.trim(),className:"inline-flex h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-[12.5px] font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50",children:[b.jsx(Bo,{className:"size-4"}),"إرسال"]})
  ]}),
  b.jsx("p",{className:"mt-1.5 text-[10px] leading-relaxed text-muted-foreground",children:"إجابات ذكاء اصطناعي مُقيّدة بنصوص نظام العمل السعودي، مع ذكر المادة؛ للتوعية لا للاستشارة القانونية."})
]}),b.jsxs("div",{className:"tb-bankwrap shrink-0 border-t border-border bg-muted/20 px-4 py-3",children:[
        b.jsxs("div",{className:"mb-2 flex flex-wrap items-center justify-between gap-2",children:[
          b.jsxs("div",{className:"flex items-center gap-1.5 text-[10.5px] font-semibold text-muted-foreground",children:[b.jsx(WD,{className:"size-3 text-gold"}),"أو اختر سؤالًا جاهزًا ليُطرح ويُجاب فورًا"]}),
          b.jsxs("div",{className:"num text-[10px] text-muted-foreground",children:["أجبت عن ",asked.length," من ",WN.length]}),
          b.jsx("button",{onClick:()=>setBankOpen(v=>!v),className:"inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[10px] font-medium text-muted-foreground hover:text-foreground",children:[b.jsx(MN,{className:$e("size-3 transition-transform",bankOpen?"":"-rotate-90")}),bankOpen?"إخفاء الأسئلة":"عرض الأسئلة"]})
        ]}),
        bankOpen&&b.jsx("div",{className:"mt-1 space-y-1.5",children:groups.map(g=>b.jsxs("div",{className:"flex flex-wrap items-center gap-1.5",children:[
          b.jsx("span",{className:"w-16 shrink-0 text-[9.5px] font-bold tracking-wide text-accent",children:g.topic}),
          g.items.map(qa=>{
            const done=asked.indexOf(qa.id)>-1;
            return b.jsxs("button",{
              onClick:()=>void ask(qa),
              disabled:busy,
              className:$e("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] transition-colors disabled:opacity-50",done?"border-accent/40 bg-accent/5 text-accent":"border-border bg-card text-foreground/80 hover:border-accent/50 hover:text-accent"),
              children:[done?b.jsx(Ai,{className:"size-3"}):b.jsx(Pa,{className:"size-3 opacity-40"}),qa.q]
            },qa.id)
          })
        ]},g.topic))})
      ]})
    ]}),
    last&&b.jsxs("div",{className:"mt-3 flex flex-wrap items-center gap-2 text-[11.5px] text-muted-foreground",children:[
      b.jsx("span",{children:"هل تريد المتابعة؟"}),
      b.jsxs("button",{onClick:()=>e("calculator"),className:"inline-flex items-center gap-1 font-semibold text-accent hover:underline",children:["احسب مستحقاتك",b.jsx(Pa,{className:"size-3"})]}),
      b.jsx("span",{className:"text-border",children:"|"}),
      b.jsxs("button",{onClick:()=>e("scanner"),className:"inline-flex items-center gap-1 font-semibold text-accent hover:underline",children:["افحص عقدك",b.jsx(Pa,{className:"size-3"})]})
    ]}),
    b.jsx("div",{className:"mt-6",children:b.jsx(is,{})})
  ]})
}
