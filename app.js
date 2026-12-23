let questions = [];
const list = document.getElementById("questionList");
const search = document.getElementById("searchInput");
const area = document.getElementById("areaFilter");
const type = document.getElementById("typeFilter");
const dialog = document.getElementById("detailDialog");

async function init(){
  try{
    const response = await fetch("data.json");
    if(!response.ok) throw new Error("Archivio non disponibile");
    questions = await response.json();
    document.getElementById("totalCount").textContent = questions.length;
    render();
  }catch(error){
    list.innerHTML = '<div class="empty">Non riesco a caricare data.json. Avvia la cartella tramite un piccolo server locale oppure verifica che il file sia presente.</div>';
  }
}
function render(){
  const term = search.value.trim().toLowerCase();
  const filtered = questions.filter(q =>
    (!area.value || q.ambito === area.value) &&
    (!type.value || q.tipologia === type.value) &&
    (!term || [q.id,q.argomento,q.ambito,q.tipologia,q.spiegazione].join(" ").toLowerCase().includes(term))
  );
  document.getElementById("resultCount").textContent = `${filtered.length} di ${questions.length}`;
  list.innerHTML = "";
  if(!filtered.length){list.innerHTML='<div class="empty">Nessun quesito corrisponde alla ricerca.</div>';return;}
  filtered.forEach(q=>{
    const card=document.createElement("article");
    card.className="q-card";
    card.innerHTML=`
      <div class="card-top"><span class="q-id">${q.id}</span><span class="level">Livello ${q.livello}</span></div>
      <h3>${escapeHtml(q.argomento)}</h3>
      <div class="chips"><span class="chip">${escapeHtml(q.ambito)}</span><span class="chip">${escapeHtml(q.tipologia)}</span></div>
      <div class="card-bottom"><span>Grado ${q.grado} · ${q.contenutoDisponibile ? "Allenamento" : "Scheda fonte"}</span><button class="open-btn" type="button">Apri scheda →</button></div>`;
    card.querySelector("button").addEventListener("click",()=>showDetail(q.id));
    list.appendChild(card);
  });
}
let selectedOption = null;
let submitted = false;
let currentQuestion = null;

function showDetail(id){
  const q=questions.find(item=>item.id===id); if(!q)return;
  currentQuestion=q;
  document.getElementById("detailId").textContent=q.id+" · GRADO "+q.grado;
  document.getElementById("detailTitle").textContent=q.argomento;
  document.getElementById("detailMeta").innerHTML=[
    q.ambito,q.dimensione,q.tipologia,"Livello "+q.livello
  ].map(x=>`<span>${escapeHtml(x)}</span>`).join("");

  const hasOriginalImage = Boolean(q.immagineOriginale);
  const hasPractice = Boolean(q.domanda) || hasOriginalImage;
  const practice = document.getElementById("practiceArea");
  practice.hidden = !hasPractice;
  document.getElementById("catalogNotice").hidden = hasPractice;
  document.getElementById("answerFeedback").hidden = true;
  document.getElementById("feedbackAnswer").textContent = "";
  document.getElementById("detailExplanation").textContent = q.spiegazione;
  document.getElementById("questionText").textContent=q.domanda || "";
  const qImage=document.getElementById("questionImage");
  const revealButton=document.getElementById("revealAnswer");
  revealButton.hidden=!hasOriginalImage;
  revealButton.disabled=false;
  revealButton.textContent="Mostra risposta e spiegazione";
  if(hasOriginalImage || q.immagine){
    qImage.src=q.immagineOriginale || q.immagine;
    qImage.alt=hasOriginalImage ? `Quesito originale ${q.id}` : "Figura del quesito";
    qImage.classList.toggle("original-question-image",hasOriginalImage);
    qImage.hidden=false;
  }else{
    qImage.hidden=true;
    qImage.removeAttribute("src");
    qImage.classList.remove("original-question-image");
  }
  document.getElementById("questionHeading").hidden=hasOriginalImage;
  document.getElementById("questionText").hidden=hasOriginalImage;
  document.getElementById("optionsList").hidden=hasOriginalImage;
  document.getElementById("submitAnswer").hidden=hasOriginalImage;

  selectedOption = q.tipoRisposta==="griglia" ? [] : null;
  submitted = false;
  const options=document.getElementById("optionsList");
  options.innerHTML="";

  if(q.tipoRisposta==="griglia"){
    const wrap=document.createElement("div");
    wrap.className="matrix-wrap";
    const table=document.createElement("table");
    table.className="matrix";
    const head=document.createElement("tr");
    head.innerHTML="<th>Funzione</th>"+q.valoriPossibili.map(v=>`<th>${escapeHtml(v)}</th>`).join("");
    const thead=document.createElement("thead"); thead.appendChild(head); table.appendChild(thead);
    const tbody=document.createElement("tbody");
    q.funzioni.forEach((formula,i)=>{
      const tr=document.createElement("tr");
      const formulaCell=document.createElement("td");
      formulaCell.textContent=formula;
      tr.appendChild(formulaCell);
      q.valoriPossibili.forEach(value=>{
        const td=document.createElement("td");
        const radio=document.createElement("input");
        radio.type="radio"; radio.name="matrix-row-"+i; radio.value=value;
        radio.setAttribute("aria-label",`Riga ${i+1}, valore ${value}`);
        radio.addEventListener("change",()=>{
          selectedOption[i]=value;
          document.getElementById("submitAnswer").disabled=selectedOption.length!==q.funzioni.length || selectedOption.some(v=>!v);
        });
        td.appendChild(radio); tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody); wrap.appendChild(table); options.appendChild(wrap);
  }else{
    (q.opzioni||[]).forEach(option=>{
      const label=document.createElement("label");
      label.className="option";
      label.innerHTML=`<input type="radio" name="answerChoice" value="${escapeHtml(option.id)}"><span class="option-letter">${escapeHtml(option.id)}.</span><span class="option-equation">${escapeHtml(option.testo)}</span>`;
      label.querySelector("input").addEventListener("change",()=>{
        selectedOption=option.id;
        document.getElementById("submitAnswer").disabled=false;
      });
      options.appendChild(label);
    });
  }
  document.getElementById("submitAnswer").disabled=true;
  document.getElementById("sourceShort").textContent="Documento "+q.annoDocumento+" · Quesito "+q.id;
  const sourceLink=document.getElementById("sourceLink");
  if(q.fonteUrl){
    sourceLink.href=q.fonteUrl;
    sourceLink.hidden=false;
  }else{
    sourceLink.hidden=true;
    sourceLink.removeAttribute("href");
  }
  dialog.showModal();
}

document.getElementById("revealAnswer").addEventListener("click",()=>{
  if(!currentQuestion || !currentQuestion.immagineOriginale || submitted)return;
  const q=currentQuestion;
  submitted=true;
  document.getElementById("feedbackLabel").textContent="Risposta corretta";
  document.getElementById("feedbackAnswer").textContent=q.risposta || "Consultare la fonte originale";
  document.getElementById("detailExplanation").textContent=q.spiegazione || "";
  document.getElementById("answerFeedback").hidden=false;
  document.getElementById("revealAnswer").disabled=true;
  document.getElementById("revealAnswer").textContent="Risposta visualizzata";
});

document.getElementById("submitAnswer").addEventListener("click",()=>{
  if(!currentQuestion || submitted || !selectedOption)return;
  const q=currentQuestion;
  let correct=false;
  let correctText="";
  if(q.tipoRisposta==="griglia"){
    correct=JSON.stringify(selectedOption)===JSON.stringify(q.rispostePerRiga);
    correctText=q.rispostePerRiga.join("; ");
    document.querySelectorAll(".matrix input").forEach(input=>input.disabled=true);
  }else{
    correct=selectedOption===q.risposta;
    correctText=q.risposta;
    document.querySelectorAll('input[name="answerChoice"]').forEach(input=>input.disabled=true);
  }
  submitted=true;
  document.getElementById("feedbackLabel").textContent=correct?"Risposta corretta":"Risposta non corretta";
  document.getElementById("feedbackAnswer").textContent="Soluzione: "+correctText;
  document.getElementById("answerFeedback").hidden=false;
  document.getElementById("submitAnswer").disabled=true;
});
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
search.addEventListener("input",render);area.addEventListener("change",render);type.addEventListener("change",render);
document.getElementById("closeDialog").addEventListener("click",()=>dialog.close());
dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});

// Doppio clic sull'immagine originale per aprirla a tutto schermo.
const imageZoomDialog=document.getElementById("imageZoomDialog");
const zoomedQuestionImage=document.getElementById("zoomedQuestionImage");
const questionImage=document.getElementById("questionImage");
questionImage.addEventListener("dblclick",()=>{
  if(questionImage.hidden || !questionImage.src)return;
  zoomedQuestionImage.src=questionImage.src;
  zoomedQuestionImage.alt=questionImage.alt+" ingrandito";
  imageZoomDialog.showModal();
});
document.getElementById("closeImageZoom").addEventListener("click",()=>imageZoomDialog.close());
imageZoomDialog.addEventListener("click",e=>{if(e.target===imageZoomDialog)imageZoomDialog.close();});

function showView(view){
  document.getElementById("homeView").hidden = view!=="home";
  document.getElementById("studentView").hidden = view!=="student";
  document.getElementById("teacherView").hidden = view!=="teacher";
  window.scrollTo(0,0);
}
document.getElementById("openStudent").addEventListener("click",()=>showView("student"));
document.getElementById("openTeacher").addEventListener("click",()=>showView("teacher"));
document.getElementById("studentHome").addEventListener("click",()=>showView("home"));
document.getElementById("teacherHome").addEventListener("click",()=>showView("home"));

init();
