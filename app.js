let questions = [];
let trash = [];
let teacherMode = false;
let teacherAuthenticated = false;
let editingId = null;
const STORAGE_KEY = "invalsiMathArchive_v18";
const LEGACY_STORAGE_KEY = "invalsiMathArchive_v17";
function statoLabel(q){
  const stato=q.statoSvolgimento || (q.svoltoInClasse ? "sempre" : "mai");
  return stato==="sempre" ? "Svolto SEMPRE" : stato==="mai" ? "Non Svolto MAI" : "Magari SÌ";
}
const list = document.getElementById("questionList");
const search = document.getElementById("searchInput");
const area = document.getElementById("areaFilter");
const type = document.getElementById("typeFilter");
const dialog = document.getElementById("detailDialog");

async function init(){
  try{
    const response = await fetch("data.json");
    if(!response.ok) throw new Error("Archivio non disponibile");
    const base = await response.json();
    const saved = localStorage.getItem(STORAGE_KEY);
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if(saved){ const state=JSON.parse(saved); questions=state.questions||base; trash=state.trash||[]; }
    else if(legacy){
      const state=JSON.parse(legacy); questions=state.questions||base; trash=state.trash||[];
      // Migrazione una tantum: tutti i quesiti partono da Svolto SEMPRE.
      questions.forEach(q=>{q.statoSvolgimento="sempre";q.svoltoInClasse=true;});
      localStorage.setItem(STORAGE_KEY,JSON.stringify({questions,trash}));
    } else questions=base;
    document.getElementById("totalCount").textContent = questions.length;
    render(); renderTeacher();
  }catch(error){
    list.innerHTML = '<div class="empty">Non riesco a caricare data.json. Avvia la cartella tramite un piccolo server locale oppure verifica che il file sia presente.</div>';
  }
}
function render(){
  const term = search.value.trim().toLowerCase();
  const filtered = questions.filter(q =>
    (!area.value || q.ambito === area.value) &&
    (!term || [q.id,q.descrizione,q.argomento,q.ambito,q.spiegazione].join(" ").toLowerCase().includes(term))
  );
  document.getElementById("resultCount").textContent = `${filtered.length} di ${questions.length}`;
  list.innerHTML = "";
  if(!filtered.length){list.innerHTML='<div class="empty">Nessun quesito corrisponde alla ricerca.</div>';return;}
  filtered.forEach(q=>{
    const card=document.createElement("article");
    card.className="q-card";
    card.innerHTML=`
      <div class="card-top"><span class="q-id">${q.id}</span><span class="level">${statoLabel(q)}</span></div>
      <h3>${escapeHtml(q.argomento || q.descrizione || "Argomento non indicato")}</h3>
      <div class="chips"><span class="chip">${escapeHtml(q.ambito||"")}</span><span class="chip">${escapeHtml(q.argomento||"")}</span></div>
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
  document.getElementById("detailTitle").textContent=q.argomento || q.descrizione || "Argomento non indicato";
  document.getElementById("detailMeta").innerHTML=[
    q.ambito,q.argomento,statoLabel(q)
  ].filter(Boolean).map(x=>`<span>${escapeHtml(x)}</span>`).join("");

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
  if(teacherMode){
    const edit=document.createElement("button"); edit.type="button"; edit.className="submit-btn"; edit.textContent="Modifica domanda"; edit.addEventListener("click",()=>openEditor(q.id));
    const del=document.createElement("button"); del.type="button"; del.className="back-home delete-inline"; del.textContent="Sposta nel cestino"; del.addEventListener("click",()=>moveToTrash(q.id));
    const foot=document.querySelector("#detailDialog .dialog-foot"); foot.replaceChildren(edit,del);
  }else{ document.querySelector("#detailDialog .dialog-foot").textContent="Il quesito è mostrato come immagine tratta dal documento originale. La risposta e la spiegazione sono nascoste fino a un clic."; }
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
search.addEventListener("input",render);area.addEventListener("change",render);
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
  if(view==="teacher" && !teacherAuthenticated) return;
  teacherMode = view==="teacher";
  document.getElementById("homeView").hidden = view!=="home";
  document.getElementById("studentView").hidden = view!=="student";
  document.getElementById("teacherView").hidden = view!=="teacher";
  if(teacherMode) renderTeacher();
  window.scrollTo(0,0);
}
document.getElementById("openStudent").addEventListener("click",()=>showView("student"));
const teacherLoginDialog = document.getElementById("teacherLoginDialog");
const teacherLoginForm = document.getElementById("teacherLoginForm");
document.getElementById("openTeacher").addEventListener("click",()=>{
  document.getElementById("teacherPassword").value = "";
  document.getElementById("teacherLoginError").hidden = true;
  teacherLoginDialog.showModal();
  document.getElementById("teacherPassword").focus();
});
document.getElementById("closeTeacherLogin").addEventListener("click",()=>teacherLoginDialog.close());
teacherLoginForm.addEventListener("submit",e=>{
  e.preventDefault();
  const now = new Date();
  const dailyPassword = String(now.getDate() + (now.getMonth() + 1));
  const entered = document.getElementById("teacherPassword").value.trim();
  if(entered !== dailyPassword){
    document.getElementById("teacherLoginError").hidden = false;
    document.getElementById("teacherPassword").select();
    return;
  }
  teacherAuthenticated = true;
  teacherLoginDialog.close();
  showView("teacher");
});
document.getElementById("studentHome").addEventListener("click",()=>showView("home"));
document.getElementById("teacherHome").addEventListener("click",()=>{teacherAuthenticated=false;showView("home");});

init();


// Gestione archivio docente: modifiche locali, esportazione e cestino.
function persist(){ localStorage.setItem(STORAGE_KEY,JSON.stringify({questions,trash})); render(); renderTeacher(); }
function renderTeacher(){
  const host=document.getElementById("teacherQuestionList"); if(!host)return;
  document.getElementById("teacherCount").textContent=`${questions.length} quesiti`;
  document.getElementById("trashCount").textContent=trash.length;
  host.innerHTML="";
  questions.forEach(q=>{
    const row=document.createElement("div"); row.className="teacher-row";
    const title=document.createElement("div"); title.innerHTML=`<strong>${escapeHtml(q.id)}</strong><span>${escapeHtml(q.argomento||q.descrizione||"Argomento non indicato")}</span><small>${statoLabel(q)}</small>`;
    const actions=document.createElement("div"); actions.className="row-actions";
    const view=document.createElement("button"); view.className="open-btn"; view.textContent="Visualizza"; view.addEventListener("click",()=>showDetail(q.id));
    actions.append(view); row.append(title,actions); host.append(row);
  });
}
function openEditor(id){
  const q=questions.find(x=>x.id===id); if(!q)return; editingId=id;
  document.getElementById("editQuestionId").textContent="QUESITO "+id;
  document.getElementById("editDescription").value=q.descrizione||q.argomento||"";
  document.getElementById("editTopic").value=q.argomento||"";
  document.getElementById("editArea").value=q.ambito||"Numeri";
  document.getElementById("editAnswer").value=q.risposta||"";
  document.getElementById("editExplanation").value=q.spiegazione||"";
  document.getElementById("editDone").value=q.statoSvolgimento || (q.svoltoInClasse ? "sempre" : "mai");
  dialog.close(); document.getElementById("editDialog").showModal();
}
function moveToTrash(id){
  const q=questions.find(x=>x.id===id); if(!q)return;
  if(!confirm(`Spostare ${id} nel cestino? Potrai recuperarlo in seguito.`))return;
  questions=questions.filter(x=>x.id!==id); trash.push({...q,eliminatoIl:new Date().toISOString()});
  dialog.close(); persist();
}
document.getElementById("editForm").addEventListener("submit",e=>{
  e.preventDefault(); const q=questions.find(x=>x.id===editingId); if(!q)return;
  q.descrizione=document.getElementById("editDescription").value.trim();
  q.argomento=document.getElementById("editTopic").value.trim();
  q.ambito=document.getElementById("editArea").value;
  q.risposta=document.getElementById("editAnswer").value.trim();
  q.spiegazione=document.getElementById("editExplanation").value.trim();
  q.statoSvolgimento=document.getElementById("editDone").value;
  q.svoltoInClasse=q.statoSvolgimento==="sempre";
  document.getElementById("editDialog").close(); persist();
});
document.getElementById("closeEditDialog").addEventListener("click",()=>document.getElementById("editDialog").close());
document.getElementById("cancelEdit").addEventListener("click",()=>document.getElementById("editDialog").close());
document.getElementById("exportArchive").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify(questions,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download="invalsi_math_data_aggiornato.json"; a.click(); URL.revokeObjectURL(url);
});
document.getElementById("showTrash").addEventListener("click",()=>{
  if(!trash.length){alert("Il cestino è vuoto.");return;}
  const lines=trash.map((q,i)=>`${i+1}. ${q.id} – ${q.descrizione||q.argomento||"Senza descrizione"}`).join("\n");
  const choice=prompt("Cestino (inserisci il numero per recuperare, oppure Annulla):\n"+lines);
  const index=Number(choice)-1; if(Number.isInteger(index)&&index>=0&&index<trash.length){const restored=trash.splice(index,1)[0];delete restored.eliminatoIl;questions.push(restored);persist();}
});
