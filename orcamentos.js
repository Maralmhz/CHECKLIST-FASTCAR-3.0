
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

  function obterCabecalhoOriginal() {
    const original = document.getElementById("template-cabecalho");
    if (!original) return "";
    const clone = original.cloneNode(true);
    const logoOriginal = document.getElementById("logoResumo") || document.getElementById("logo-oficina");
    const logoClone = clone.querySelector("#logoResumo");
    const src = logoOriginal?.currentSrc || logoOriginal?.src || "";
    if (logoClone && src) logoClone.setAttribute("src", src);
    return clone.outerHTML;
  }

  function dadosFolhaPecasServicos() {
    const valor = id => (document.getElementById(id)?.value || "").trim();
    const pecas = (itensOrcamento || []).filter(i => i.tipo === "peca");
    const servicos = (itensOrcamento || []).filter(i => i.tipo === "servico");
    const esc = s => String(s || "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
    const linhas = lista => lista.length
      ? lista.map(i => '<tr><td>' + esc(i.descricao) + '</td><td>' + moeda(i.valor) + '</td></tr>').join("")
      : '<tr><td colspan="2">Nenhum item informado</td></tr>';
    const cliente = valor("orcCliente") || valor("nome_cliente") || "Não informado";
    const placa = (valor("orcPlaca") || valor("placa")).toUpperCase() || "Não informada";
    const modelo = valor("orcModelo") || valor("modelo") || "Não informado";
    const origem = valor("orcOrigemAtendimento") || valor("origem_atendimento") || "Não informado";
    const data = new Date().toLocaleDateString("pt-BR");
    const totalPecas = total(pecas), totalServicos = total(servicos);
    const cabecalho = obterCabecalhoOriginal();
    const rodapes = Array.from(document.querySelectorAll("#resumoContainer .os-footer"));
    const rodape = rodapes.length ? rodapes[rodapes.length - 1].outerHTML : '<div class="os-footer"><span>Documento emitido em ' + data + '</span></div>';
    const estilos = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .map(link => '<link rel="stylesheet" href="' + link.href + '">').join("");
    const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Peças e serviços - ' + esc(placa) + '</title>' + estilos +
      '<style>@page{size:A4;margin:8mm}html,body{margin:0;padding:0;background:#fff;color:#333;-webkit-print-color-adjust:exact;print-color-adjust:exact}.fastcar-budget-paper{width:100%;max-width:none;margin:0;padding:10mm;box-sizing:border-box;box-shadow:none}.fastcar-budget-paper .os-header{display:flex!important;position:static!important}.fastcar-budget-paper .os-footer{display:block!important;position:static!important;margin-top:18px}.fastcar-budget-paper .os-box{break-inside:avoid;page-break-inside:avoid}.fastcar-budget-paper .os-table td:last-child{text-align:right;white-space:nowrap;width:28%}.fastcar-budget-toolbar{display:flex;flex-wrap:wrap;gap:8px;margin:12px auto;max-width:800px}.fastcar-budget-toolbar button{padding:10px 13px;border:0;border-radius:6px;background:#2456a6;color:#fff;font-weight:bold}.fastcar-budget-toolbar .sec{background:#555}@media print{.fastcar-budget-toolbar{display:none!important}.fastcar-budget-paper{border:0!important}}</style></head><body>' +
      '<div class="fastcar-budget-toolbar"><button onclick="window.print()">Imprimir / salvar PDF</button><button class="sec" id="baixarFolha">Baixar página</button><button class="sec" id="compartilharFolha">Compartilhar / enviar</button><button class="sec" id="copiarPecasPdf">Copiar peças</button><button class="sec" id="copiarServicosPdf">Copiar serviços</button></div>' +
      '<section class="os-paper fastcar-budget-paper">' + cabecalho +
      '<div class="os-box"><div class="os-box-title">ORÇAMENTO — PEÇAS E SERVIÇOS</div><div class="os-line"><strong>Emitido em:</strong> ' + data + '</div></div>' +
      '<div class="os-grid-2"><div class="os-box"><div class="os-box-title">CLIENTE</div><div class="os-line"><strong>Nome:</strong> ' + esc(cliente) + '</div><div class="os-line"><strong>Associação / seguradora:</strong> ' + esc(origem) + '</div></div>' +
      '<div class="os-box"><div class="os-box-title">VEÍCULO</div><div class="os-line"><strong>Placa:</strong> ' + esc(placa) + '</div><div class="os-line"><strong>Modelo:</strong> ' + esc(modelo) + '</div></div></div>' +
      '<div class="os-box"><div class="os-box-title">PEÇAS</div><table class="os-table"><thead><tr><th>Descrição</th><th>Valor</th></tr></thead><tbody>' + linhas(pecas) + '</tbody></table><div class="os-line"><strong>Subtotal de peças:</strong> ' + moeda(totalPecas) + '</div></div>' +
      '<div class="os-box"><div class="os-box-title">MÃO DE OBRA / SERVIÇOS</div><table class="os-table"><thead><tr><th>Descrição</th><th>Valor</th></tr></thead><tbody>' + linhas(servicos) + '</tbody></table><div class="os-line"><strong>Subtotal de serviços:</strong> ' + moeda(totalServicos) + '</div></div>' +
      '<div class="os-total-row"><span>TOTAL GERAL:</span><span class="os-total-value">' + moeda(total(pecas.concat(servicos))) + '</span></div>' + rodape +
      '</section></body></html>';
    const texto = ["PEÇAS E SERVIÇOS", "Cliente: " + cliente, "Placa: " + placa, "Veículo: " + modelo, "Origem: " + origem, "", "PEÇAS", ...pecas.map(i => i.descricao + " — " + moeda(i.valor)), "Subtotal: " + moeda(totalPecas), "", "MÃO DE OBRA / SERVIÇOS", ...servicos.map(i => i.descricao + " — " + moeda(i.valor)), "Subtotal: " + moeda(totalServicos), "", "TOTAL GERAL: " + moeda(total(pecas.concat(servicos)))].join("\n");
    return { html, texto, placa };
  }
  function imprimirOrcamentoRapido() {
    if (!itensOrcamento || !itensOrcamento.length) { alert("Adicione peças ou serviços antes de abrir a folha."); return; }
    const dados = dadosFolhaPecasServicos();
    const w = window.open("", "_blank");
    if (!w) { alert("Permita a abertura de janelas para abrir a folha de peças e serviços."); return; }
    w.document.open(); w.document.write(dados.html); w.document.close();
    w.document.getElementById("baixarFolha").addEventListener("click", () => window.baixarFolhaPecasServicos());
    w.document.getElementById("compartilharFolha").addEventListener("click", () => window.compartilharFolhaPecasServicos());
    const copiarLista = async tipo => {
      const lista = (itensOrcamento || []).filter(i => i.tipo === tipo);
      const titulo = tipo === "peca" ? "PEÇAS" : "SERVIÇOS";
      if (!lista.length) { w.alert("Não há " + titulo.toLowerCase() + " cadastrados."); return; }
      const conteudo = [titulo, ...lista.map(i => i.descricao + " — " + moeda(i.valor)), "", "TOTAL: " + moeda(total(lista))].join("\\n");
      try { await w.navigator.clipboard.writeText(conteudo); w.alert("Lista de " + titulo.toLowerCase() + " copiada!"); }
      catch (_) { w.alert("Não foi possível copiar automaticamente neste navegador."); }
    };
    w.document.getElementById("copiarPecasPdf").addEventListener("click", () => copiarLista("peca"));
    w.document.getElementById("copiarServicosPdf").addEventListener("click", () => copiarLista("servico"));
    w.focus();
  }

  // Impressão nativa: mantém textos selecionáveis e copiáveis no PDF.
  window.gerarPDFResumo = function () {
    if (typeof atualizarResumoOS === "function") atualizarResumoOS();
    const resumo = document.getElementById("resumoContainer");
    if (!resumo) { alert("Não foi possível localizar o checklist para impressão."); return; }

    const somenteFolha = !window.confirm(
      "Como deseja gerar o PDF?\n\nOK — Checklist completo + folha separada de peças e serviços.\nCancelar — Somente a folha de peças e serviços."
    );
    if (!somenteFolha && (!itensOrcamento || !itensOrcamento.length)) {
      alert("Não há peças ou serviços cadastrados para montar a folha separada.");
      return;
    }
    if (somenteFolha && (!itensOrcamento || !itensOrcamento.length)) {
      alert("Não há peças ou serviços cadastrados para imprimir.");
      return;
    }

    const dados = dadosFolhaPecasServicos();
    const parser = new DOMParser();
    const folhaDoc = parser.parseFromString(dados.html, "text/html");
    const toolbar = folhaDoc.querySelector(".toolbar");
    if (toolbar) toolbar.remove();

    const w = window.open("", "_blank");
    if (!w) { alert("Permita a abertura de janelas para gerar o PDF."); return; }

    const estilos = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .map(link => '<link rel="stylesheet" href="' + link.href + '">').join("");
    const checklistClone = somenteFolha ? null : resumo.cloneNode(true);
    if (checklistClone) {
      const imagensOriginais = Array.from(resumo.querySelectorAll("img"));
      const imagensClonadas = Array.from(checklistClone.querySelectorAll("img"));
      imagensClonadas.forEach((img, index) => {
        const original = imagensOriginais[index];
        const src = original?.currentSrc || original?.src || img.getAttribute("src");
        if (src) img.setAttribute("src", src);
      });
    }
    const conteudoChecklist = checklistClone ? checklistClone.outerHTML : "";
    const quebra = somenteFolha ? "" : '<div class="force-page-break"></div>';
    const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>OS-' +
      String(dados.placa).replace(/[^A-Z0-9-]/gi, "") + '</title>' + estilos +
      '<style>@page{size:A4;margin:8mm}html,body{background:#fff!important;margin:0!important;padding:0!important;color:#222!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}#resumoContainer.os-paper{width:190mm;max-width:none;margin:0 auto;padding:8mm;box-sizing:border-box;box-shadow:none}.os-header{display:flex!important;position:static!important}.os-footer{display:block!important;position:static!important}.os-box,.os-header,.os-assinaturas{break-inside:avoid;page-break-inside:avoid}.os-badge.ok{background:#e6fffa!important;color:#006d5b!important;border-color:#b2f5ea!important}.os-badge.no{background:#fff5f5!important;color:#c53030!important;border-color:#feb2b2!important}.fastcar-print-sheet{break-before:page;page-break-before:always;width:190mm;max-width:none;margin:0 auto;padding:8mm;box-sizing:border-box;border:0;box-shadow:none}.fastcar-print-sheet .os-header{display:flex!important}.fastcar-print-sheet .os-footer{display:block!important}.force-page-break{break-before:page!important;page-break-before:always!important;height:0!important}@media print{button,.no-pdf,.tabs{display:none!important}}</style></head><body>' +
      conteudoChecklist + quebra + (somenteFolha ? '<section class="fastcar-print-sheet">' : '<section class="fastcar-print-sheet">') + folhaDoc.body.innerHTML +
      '</section></body></html>';

    w.onload = () => {
      const imagens = Array.from(w.document.images);
      Promise.all(imagens.map(img => img.complete ? Promise.resolve() : new Promise(resolve => {
        img.onload = resolve; img.onerror = resolve;
      }))).then(() => { w.focus(); w.print(); });
    };
    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  window.baixarFolhaPecasServicos = function () {
    if (!itensOrcamento || !itensOrcamento.length) { alert("Adicione peças ou serviços antes de baixar."); return; }
    const dados = dadosFolhaPecasServicos();
    const blob = new Blob([dados.html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "pecas-servicos-" + (dados.placa.replace(/[^A-Z0-9-]/g, "") || "veiculo") + ".html";
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };

  window.compartilharFolhaPecasServicos = async function () {
    if (!itensOrcamento || !itensOrcamento.length) { alert("Adicione peças ou serviços antes de compartilhar."); return; }
    const dados = dadosFolhaPecasServicos();
    const arquivo = new File([dados.html], "pecas-servicos-" + (dados.placa.replace(/[^A-Z0-9-]/g, "") || "veiculo") + ".html", { type: "text/html" });
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [arquivo] }))) {
        await navigator.share({ title: "Peças e serviços - " + dados.placa, text: dados.texto, files: [arquivo] });
      } else if (navigator.share) {
        await navigator.share({ title: "Peças e serviços - " + dados.placa, text: dados.texto });
      } else {
        await navigator.clipboard.writeText(dados.texto);
        alert("Seu navegador não oferece compartilhamento direto. A relação foi copiada; cole no WhatsApp ou outro aplicativo.");
      }
    } catch (e) {
      if (e.name !== "AbortError") {
        try { await navigator.clipboard.writeText(dados.texto); alert("Não foi possível abrir o compartilhamento. A relação foi copiada para você enviar."); }
        catch (_) { alert("Não foi possível compartilhar neste navegador. Use Baixar página ou Imprimir / salvar PDF."); }
      }
    }
  };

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
