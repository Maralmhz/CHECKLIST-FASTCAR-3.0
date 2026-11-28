// firebase_app.js - PADRÃO SaaS MULTI OFICINA ✅ V2.2 - BLINDAGEM PLACA

const getFirebaseConfig = () => {
    if (!window.FIREBASE_CONFIG) {
        throw new Error("FIREBASE_CONFIG não definido em config.js");
    }

    return window.FIREBASE_CONFIG;
};

function validarFirebaseConfig(config) {
    const camposObrigatorios = ["apiKey", "authDomain", "projectId", "storageBucket", "messagingSenderId", "appId"];
    const faltando = camposObrigatorios.filter((campo) => !config?.[campo]);

    if (faltando.length > 0) {
        throw new Error(`FIREBASE_CONFIG incompleto. Campos ausentes: ${faltando.join(", ")}`);
    }
}

let firebaseApp = null;
let firestoreDB = null;

async function initFirebase() {
    if (firebaseApp) return { app: firebaseApp, db: firestoreDB };

    const { initializeApp } = await import(
        "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js"
    );
    const { getFirestore } = await import(
        "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js"
    );

    const config = getFirebaseConfig();
    validarFirebaseConfig(config);

    if (!window.OFICINA_CONFIG?.oficina_id) {
        throw new Error("OFICINA_CONFIG.oficina_id não definido");
    }

    firebaseApp = initializeApp(config);
    firestoreDB = getFirestore(firebaseApp);

    console.log("🔥 Firebase inicializado:", window.OFICINA_CONFIG.oficina_id);

    return { app: firebaseApp, db: firestoreDB };
}

function getOficinaId() {
    return window.OFICINA_CONFIG.oficina_id;
}

function gerarCaminhoData(dataISO) {
    const data = new Date(dataISO);
    const ano = String(data.getFullYear());
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    return { ano, mes };
}

function caminhoChecklist(checklistId, dataCriacao) {
    const oficinaId = getOficinaId();
    const { ano, mes } = gerarCaminhoData(dataCriacao);

    return {
        colecao: `oficinas/${oficinaId}/checklists/${ano}/${mes}`,
        docId: String(checklistId)
    };
}

export async function salvarChecklist(checklist) {
    try {
        console.log("📦 Checklist recebido:", checklist);

        const { db } = await initFirebase();
        const { doc, setDoc, serverTimestamp } = await import(
            "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js"
        );

        const { colecao, docId } = caminhoChecklist(
            checklist.id,
            checklist.data_criacao
        );

        const dados = {
            ...checklist,
            oficina_id: getOficinaId(),
            criado_em: checklist.data_criacao || new Date().toISOString(),
            atualizado_em: new Date().toISOString(),
            created_at: serverTimestamp(),
            updated_at: serverTimestamp()
        };

        await setDoc(doc(db, colecao, docId), dados, { merge: true });
        console.log(`✅ Checklist salvo: ${colecao}/${docId}`);

        if (checklist.placa) {
            await atualizarIndiceVeiculo(checklist);
        } else {
            console.warn("⚠️ Checklist salvo sem placa.");
        }

    } catch (error) {
        console.error("❌ Erro salvar checklist:", error);
        throw error;
    }
}

async function atualizarIndiceVeiculo(checklist) {
    try {
        const { db } = await initFirebase();
        const { doc, setDoc, arrayUnion, serverTimestamp } = await import(
            "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js"
        );

        const oficinaId = getOficinaId();

        if (!checklist.placa || typeof checklist.placa !== "string") {
            console.warn("⚠️ Placa inválida ou ausente. Índice não será criado.");
            return;
        }

        const placa = checklist.placa
            .replace(/[^A-Z0-9]/gi, "")
            .toUpperCase()
            .trim();

        if (!placa) {
            console.warn("⚠️ Placa vazia após normalização. Abortando índice.");
            return;
        }

        const refVeiculo = doc(db, "oficinas", oficinaId, "veiculos", placa);

        await setDoc(refVeiculo, {
            placa,
            ultima_visita: checklist.data_criacao,
            historico_ids: arrayUnion(checklist.id),
            atualizado_em: new Date().toISOString(),
            updated_at: serverTimestamp()
        }, { merge: true });

        console.log(`🚗 ✅ VEÍCULO SALVO: ${placa}`);

    } catch (error) {
        console.error("❌ VEÍCULO FALHOU:", error);
    }
}


export async function salvarOrcamentoNoFirebase(orcamento) {
    const { db } = await initFirebase();
    const { doc, setDoc, serverTimestamp } = await import("https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js");
    const data = new Date(orcamento.data_criacao || new Date().toISOString());
    const ano = String(data.getFullYear());
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const caminho = "oficinas/" + getOficinaId() + "/orcamentos/" + ano + "/" + mes;
    const dados = { ...orcamento, oficina_id: getOficinaId(), atualizado_em: new Date().toISOString(), updated_at: serverTimestamp() };
    await setDoc(doc(db, caminho, String(orcamento.id)), dados, { merge: true });
}


export async function buscarOrcamentosNuvem() {
    const { db } = await initFirebase();
    const { collection, getDocs, query, orderBy, limit } = await import("https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js");
    const now = new Date();
    const periods = [new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() - 1, 1)];
    const groups = await Promise.all(periods.map(async date => {
        const year = String(date.getFullYear());
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const ref = collection(db, "oficinas/" + getOficinaId() + "/orcamentos/" + year + "/" + month);
        const q = query(ref, orderBy("data_criacao", "desc"), limit(100));
        const snap = await getDocs(q);
        return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    }));
    const map = new Map();
    groups.flat().forEach(item => map.set(String(item.id), item));
    return Array.from(map.values());
}

export async function buscarChecklistsMes(ano, mes, limite = 20) {
    const { db } = await initFirebase();
    const { collection, getDocs, query, orderBy, limit } = await import(
        "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js"
    );

    const oficinaId = getOficinaId();
    const mesFormatado = String(mes).padStart(2, "0");

    const ref = collection(db, `oficinas/${oficinaId}/checklists/${ano}/${mesFormatado}`);
    const q = query(ref, orderBy("data_criacao", "desc"), limit(limite));

    const snapshot = await getDocs(q);
    const checklists = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
    }));

    console.log(`☁️ ${checklists.length} checklists ${ano}/${mesFormatado}`);
    return checklists;
}

// ================================
// ✅ NOVA FUNÇÃO - MÊS ATUAL
// ================================
export async function buscarChecklistsMesAtual() {
    const agora = new Date();
    const ano = agora.getFullYear();
    const mes = agora.getMonth() + 1;
    
    console.log(`📅 Buscando checklists de ${mes}/${ano}`);
    return buscarChecklistsMes(ano, mes, 100);
}

// ================================
// 🔧 COMPATIBILIDADE CHECKLIST.JS
// ================================
export async function salvarNoFirebase(checklist) {
    console.log("🔥 salvandoNoFirebase → salvarChecklist");
    return salvarChecklist(checklist);
}

export async function buscarChecklistsNuvem() {
    const agora = new Date();
    const periodos = [
        { ano: agora.getFullYear(), mes: agora.getMonth() + 1 },
        { ano: new Date(agora.getFullYear(), agora.getMonth() - 1, 1).getFullYear(), mes: new Date(agora.getFullYear(), agora.getMonth() - 1, 1).getMonth() + 1 }
    ];

    const listas = await Promise.all(
        periodos.map(({ ano, mes }) => buscarChecklistsMes(ano, mes, 100))
    );

    const mapa = new Map();
    listas.flat().forEach((item) => {
        if (!item?.id) return;
        mapa.set(String(item.id), item);
    });

    return Array.from(mapa.values()).sort((a, b) =>
        new Date(b.data_criacao || 0) - new Date(a.data_criacao || 0)
    );
}
