
(function () {
  let modoAtual = "inicio";
  let orcamentoConvertidoId = null;
  const ler = (chave) => { try { return JSON.parse(localStorage.getItem(chave) || "[]"); } catch (_) { return []; } };
  const gravar = (chave, dados) => localStorage.setItem(chave, JSON.stringify(dados));
  const total = (itens) => (itens || []).reduce((s, i) => s + Number(i.valor || 0), 0);
  const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  function prepararOrcamentoRapido() {
    const aba = document.getElementById("orcamento");
    if (!aba || document.getElementById("dadosOrcamentoRapido")) return;
    const dados = document.createElement("section");
    dados.id = "dadosOrcamentoRapido";
    dados.className = "fastcar-budget-meta";
    dados.style.display = "none";
    dados.innerHTML = '<div class="section-title">DADOS DO ORÇAMENTO (OPCIONAL)</div><div class="form-row"><div class="form-group"><label for="orcCliente">Cliente</label><input id="orcCliente" type="text" placeholder="Nome do cliente"></div><div class="form-group"><label for="orcPlaca">Placa</label><input id="orcPlaca" type="text" maxlength="8" placeholder="ABC1D23"></div></div><div class="form-row"><div class="form-group"><label for="orcOrigemAtendimento">Associação / seguradora / particular</label><input id="orcOrigemAtendimento" type="text" list="lista-origens-orcamento" placeholder="Selecione ou digite o nome"><datalist id="lista-origens-orcamento"><option value="Porto Mais"></option><option value="FR Brasil"></option><option value="Bradesco Seguros"></option><option value="Porto Seguro"></option><option value="Particular"></option></datalist></div></div><div class="form-row"><div class="form-group"><label for="orcModelo">Veículo / Modelo</label><input id="orcModelo" type="text" placeholder="Marca e modelo"></div><div class="form-group"><label for="orcChassi">Chassi (opcional)</label><input id="orcChassi" type="text" maxlength="17" placeholder="Chassi"></div></div><p style="font-size:12px;color:#666">Você pode completar esses dados ao transformar o orçamento em checklist.</p>';
    const titulo = aba.querySelector(".section-title");
    titulo.insertAdjacentElement("afterend", dados);
    const tabela = aba.querySelector("#tabelaPecas");
    const bloco = tabela && tabela.closest("div[style]");
    const acoes = document.createElement("div");
    acoes.id = "acoesOrcamentoRapido";
    acoes.className = "action-buttons";
    acoes.style.display = "none";
    acoes.innerHTML = '<button type="button" class="btn-primary" id="btnPdfOrcamentoRapido">🖨️ Imprimir / salvar PDF</button><button type="button" class="btn-success" id="btnSalvarOrcamentoRapido">💾 Salvar orçamento</button><button type="button" class="btn-secondary" onclick="voltarInicioFastCar()">↩ Voltar ao início</button>';
    (bloco || aba.querySelector(".content")).appendChild(acoes);
    document.getElementById("btnSalvarOrcamentoRapido").addEventListener("click", salvarOrcamentoIndependente);
    document.getElementById("btnPdfOrcamentoRapido").addEventListener("click", imprimirOrcamentoRapido);
  }

  window.iniciarModoFastCar = function (modo) {
    modoAtual = Number(modo) === 1 ? "orcamento" : "checklist";
    document.getElementById("telaInicialFastCar").style.display = "none";
    document.querySelector(".tabs").style.display = "flex";
    prepararOrcamentoRapido();
    const dados = document.getElementById("dadosOrcamentoRapido");
    const acoes = document.getElementById("acoesOrcamentoRapido");
    if (dados) dados.style.display = modoAtual === "orcamento" ? "block" : "none";
    if (acoes) acoes.style.display = modoAtual === "orcamento" ? "flex" : "none";
    if (modoAtual === "orcamento") {
      ["orcCliente", "orcPlaca", "orcModelo", "orcChassi", "orcOrigemAtendimento"].forEach(id => { const e = document.getElementById(id); if (e) e.value = ""; });
      window.__fastcarOrcamentoEmConversao = null;
      itensOrcamento = [];
      renderizarTabela();
      switchTab("orcamento");
    } else {
      switchTab("novo-checklist");
      if (typeof showStep === "function") showStep(1);
    }
  };

  window.voltarInicioFastCar = function () {
    document.querySelectorAll(".tab-content").forEach(e => e.classList.remove("active"));
    document.querySelector(".tabs").style.display = "none";
    document.getElementById("telaInicialFastCar").style.display = "block";
    modoAtual = "inicio";
  };

  window.copiarItensOrcamento = async function (tipo) {
    const itens = (itensOrcamento || []).filter(i => i.tipo === tipo);
    const nome = tipo === "peca" ? "PEÇAS" : "SERVIÇOS";
    if (!itens.length) { alert("Não há " + nome.toLowerCase() + " cadastrados."); return; }
    const texto = [nome, ...itens.map(i => i.descricao + " — " + moeda(i.valor)), "", "TOTAL: " + moeda(total(itens))].join("\n");
    try { await navigator.clipboard.writeText(texto); alert("Lista de " + nome.toLowerCase() + " copiada!"); }
    catch (e) {
      const campo = document.createElement("textarea"); campo.value = texto; document.body.appendChild(campo); campo.select();
      const ok = document.execCommand("copy"); campo.remove(); alert(ok ? "Lista copiada!" : "Não foi possível copiar neste navegador.");
    }
  };

  function imprimirOrcamentoRapido() {
    if (!itensOrcamento || !itensOrcamento.length) { alert("Adicione peças ou serviços antes de imprimir."); return; }
    const w = window.open("", "_blank");
    if (!w) { alert("Permita a abertura de janelas para imprimir o orçamento."); return; }
    const cfg = window.OFICINA_CONFIG || {};
    w.document.open();
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Orçamento</title><style>body{font:14px Arial;padding:28px;color:#222}header{border-bottom:3px solid #2456a6;padding-bottom:14px;margin-bottom:22px}table{width:100%;border-collapse:collapse;margin-bottom:20px}td,th{padding:9px;border-bottom:1px solid #ddd;text-align:left}.valor{text-align:right}.total{text-align:right;font-size:22px;font-weight:bold;border-top:2px solid #222;padding-top:14px}.toolbar{display:flex;gap:10px;margin:0 0 22px}.toolbar button{padding:10px 14px;border:0;border-radius:6px;background:#2456a6;color:white;font-weight:bold;cursor:pointer}@media print{.toolbar{display:none}body{padding:0}}</style></head><body><div class="toolbar"><button type="button" id="copiarPecasPdf">Copiar peças</button><button type="button" id="copiarServicosPdf">Copiar serviços</button></div><header><h1 id="oficina"></h1><p id="contato"></p><h2>ORÇAMENTO</h2><p id="data"></p></header><p>Cliente: <span id="cliente"></span></p><p>Veículo: <span id="modelo"></span> | Placa: <span id="placa"></span></p><p>Chassi: <span id="chassi"></span></p><h3>PEÇAS</h3><table><tbody id="pecas"></tbody></table><h3>MÃO DE OBRA / SERVIÇOS</h3><table><tbody id="servicos"></tbody></table><div class="total" id="total"></div><p style="margin-top:45px;text-align:center;color:#777">Orçamento sujeito à confirmação pela oficina.</p></body></html>');
    w.document.close();
    const set = (id, value) => { w.document.getElementById(id).textContent = value || "Não informado"; };
    set("oficina", cfg.nome || "OFICINA"); set("contato", [cfg.endereco, cfg.telefone].filter(Boolean).join(" | "));
    set("data", "Emitido em " + new Date().toLocaleString("pt-BR"));
    set("cliente", document.getElementById("orcCliente").value); set("modelo", document.getElementById("orcModelo").value);
    set("placa", document.getElementById("orcPlaca").value); set("chassi", document.getElementById("orcChassi").value);
    const addRows = (id, itens) => { const body = w.document.getElementById(id); itens.forEach(item => { const tr = w.document.createElement("tr"); const desc = w.document.createElement("td"); const valor = w.document.createElement("td"); desc.textContent = item.descricao; valor.textContent = moeda(item.valor); valor.className = "valor"; tr.append(desc, valor); body.appendChild(tr); }); };
    addRows("pecas", itensOrcamento.filter(i => i.tipo === "peca")); addRows("servicos", itensOrcamento.filter(i => i.tipo === "servico"));
    set("total", "TOTAL GERAL: " + moeda(total(itensOrcamento)));
    const copiarNoPdf = async (tipo) => {
      const lista = itensOrcamento.filter(item => item.tipo === tipo);
      const titulo = tipo === "peca" ? "PEÇAS" : "SERVIÇOS";
      if (!lista.length) { w.alert("Não há " + titulo.toLowerCase() + " neste orçamento."); return; }
      const texto = [titulo, ...lista.map(item => item.descricao + " — " + moeda(item.valor)), "", "TOTAL: " + moeda(total(lista))].join("\\n");
      try { await w.navigator.clipboard.writeText(texto); w.alert("Lista de " + titulo.toLowerCase() + " copiada!"); }
      catch (e) {
        const campo = w.document.createElement("textarea"); campo.value = texto; w.document.body.appendChild(campo); campo.select();
        const ok = w.document.execCommand("copy"); campo.remove(); w.alert(ok ? "Lista copiada!" : "Não foi possível copiar neste navegador.");
      }
    };
    w.document.getElementById("copiarPecasPdf").addEventListener("click", () => copiarNoPdf("peca"));
    w.document.getElementById("copiarServicosPdf").addEventListener("click", () => copiarNoPdf("servico"));
    w.focus();
  }
  async function salvarOrcamentoIndependente() {
    if (!itensOrcamento || !itensOrcamento.length) { alert("Adicione pelo menos uma peça ou serviço antes de salvar."); return; }
    const agora = new Date().toISOString();
    const orcamento = {
      id: "orc-" + Date.now(), tipo: "orcamento", data_criacao: agora, atualizado_em: agora,
      nome_cliente: document.getElementById("orcCliente").value.trim(),
      origem_atendimento: document.getElementById("orcOrigemAtendimento").value.trim(),
      placa: document.getElementById("orcPlaca").value.trim().toUpperCase(),
      modelo: document.getElementById("orcModelo").value.trim(),
      chassi: document.getElementById("orcChassi").value.trim(),
      itensOrcamento: itensOrcamento.map(i => ({ ...i })), status: "independente",
      oficina_id: window.OFICINA_CONFIG && window.OFICINA_CONFIG.oficina_id || "sem_identificacao"
    };
    const lista = ler("orcamentos"); lista.unshift(orcamento); gravar("orcamentos", lista);
    let retorno = " salvo neste dispositivo.";
    try {
      const firebase = await import("./firebase_app.js");
      if (firebase.salvarOrcamentoNoFirebase) { await firebase.salvarOrcamentoNoFirebase(orcamento); retorno = " salvo neste dispositivo e na nuvem."; }
    } catch (e) { console.warn("Falha ao sincronizar orçamento:", e); retorno += " A nuvem não respondeu; o registro local foi mantido."; }
    itensOrcamento = []; renderizarTabela();
    alert("Orçamento " + orcamento.id + retorno);
    switchTab("historico");
  }
  window.salvarOrcamentoIndependente = salvarOrcamentoIndependente;

  window.completarChecklistOrcamento = function (id) {
    const orcamento = ler("orcamentos").find(o => String(o.id) === String(id));
    if (!orcamento) return;
    orcamentoConvertidoId = orcamento.id;
    window.__fastcarOrcamentoEmConversao = orcamento.id;
    const preencher = (id, valor) => { const el = document.getElementById(id); if (el) el.value = valor || ""; };
    preencher("placa", orcamento.placa); preencher("modelo", orcamento.modelo);
    preencher("chassi", orcamento.chassi); preencher("nome_cliente", orcamento.nome_cliente); preencher("origem_atendimento", orcamento.origem_atendimento);
    itensOrcamento = (orcamento.itensOrcamento || []).map(i => ({ ...i }));
    renderizarTabela();
    document.getElementById("dadosOrcamentoRapido").style.display = "none";
    document.getElementById("acoesOrcamentoRapido").style.display = "none";
    modoAtual = "conversao";
    document.querySelector(".tabs").style.display = "flex";
    switchTab("novo-checklist");
    if (typeof showStep === "function") showStep(1);
    alert("Orçamento carregado no checklist. Complete a inspeção e os dados restantes e salve. As peças e serviços já foram preenchidos.");
  };

  const carregarOriginal = window.carregarHistorico;
  if (typeof carregarOriginal === "function") {
    window.carregarHistorico = function () {
      carregarOriginal();
      const destino = document.getElementById("checklistsList");
      if (!destino) return;
      const orcamentosLocais = ler("orcamentos");
      if (orcamentosLocais.length) { const vazio = document.getElementById("emptyMessage"); if (vazio) vazio.style.display = "none"; }
      orcamentosLocais.forEach(o => {
        const card = document.createElement("div"); card.className = "checklist-item";
        const info = document.createElement("div"); info.className = "checklist-info";
        const h = document.createElement("h4"); h.textContent = (o.placa || "SEM PLACA") + " — ORÇAMENTO";
        const p = document.createElement("p"); p.textContent = (o.nome_cliente || "Cliente não informado") + " | " + new Date(o.data_criacao).toLocaleDateString("pt-BR") + " | " + (o.status === "convertido" ? "Convertido em checklist" : "Orçamento independente") + " | " + moeda(total(o.itensOrcamento));
        info.append(h, p); card.appendChild(info);
        const acoes = document.createElement("div"); acoes.className = "checklist-actions";
        if (o.status !== "convertido") {
          const b = document.createElement("button"); b.className = "btn-small btn-primary"; b.textContent = "Completar checklist";
          b.addEventListener("click", () => window.completarChecklistOrcamento(o.id)); acoes.appendChild(b);
        }
        card.appendChild(acoes); destino.appendChild(card);
      });
      import("./firebase_app.js").then(async m => {
        const locais = ler("orcamentos");
        let alterou = false;
        for (const item of locais) {
          if (item.sincronizado === false && m.salvarOrcamentoNoFirebase) {
            try { await m.salvarOrcamentoNoFirebase(item); item.sincronizado = true; alterou = true; }
            catch (e) { console.warn("Orçamento aguardando sincronização:", item.id, e); }
          }
        }
        if (alterou) gravar("orcamentos", locais);
        if (!window.__fastcarOrcamentosNuvemConsultados) {
          window.__fastcarOrcamentosNuvemConsultados = true;
          const nuvem = m.buscarOrcamentosNuvem ? await m.buscarOrcamentosNuvem() : [];
          const mapa = new Map(locais.map(x => [String(x.id), x]));
          let mudou = false;
          (nuvem || []).forEach(x => {
            const atual = mapa.get(String(x.id));
            if (!atual || new Date(x.atualizado_em || x.data_criacao) > new Date(atual.atualizado_em || atual.data_criacao)) { mapa.set(String(x.id), x); mudou = true; }
          });
          if (mudou) { gravar("orcamentos", Array.from(mapa.values())); window.carregarHistorico(); }
        }
      }).catch(e => console.warn("Falha ao sincronizar orçamentos da nuvem:", e));
    };
  }

  const salvarChecklistOriginal = window.salvarChecklist;
  if (typeof salvarChecklistOriginal === "function") {
    window.salvarChecklist = async function () {
      const convertido = orcamentoConvertidoId;
      if (!document.getElementById("placa").value.trim()) { alert("Preencha a placa antes de salvar o checklist."); return; }
      await salvarChecklistOriginal();
      if (convertido) {
        const lista = ler("orcamentos");
        const o = lista.find(x => String(x.id) === String(convertido));
        const checks = ler("checklists");
        const checklistGerado = checks.find(c => String(c.orcamento_id) === String(convertido));
        if (o && checklistGerado) {
          o.status = "convertido"; o.checklist_id = checklistGerado.id; o.atualizado_em = new Date().toISOString(); gravar("orcamentos", lista);
          try { const firebase = await import("./firebase_app.js"); if (firebase.salvarOrcamentoNoFirebase) await firebase.salvarOrcamentoNoFirebase(o); }
          catch (e) { console.warn("Orçamento convertido localmente; atualização na nuvem pendente:", e); }
        }
        orcamentoConvertidoId = null; window.__fastcarOrcamentoEmConversao = null;
        window.carregarHistorico();
      }
    };
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelector(".tabs").style.display = "none";
    document.querySelectorAll(".tab-content").forEach(e => e.classList.remove("active"));
    prepararOrcamentoRapido();
  });
})();
