// js/admin.js
// Painel administrativo: protege a rota para 'admin', lista produtos em tabela,
// mostra didaticamente como capturar o id_produto para atualizar.html,
// alterna a coluna booleana 'status' (Ativo / Inativo) em 'produtos',
// gerencia fornecedores (tabela 'fornecedor') em modal com filtros "Ativos" e "Inativos"
// e verifica validade, lote e estoque dos produtos em modal com alertas Verde, Amarelo e Vermelho

document.addEventListener('DOMContentLoaded', () => {
    const infoAdmin = document.getElementById('info-admin');
    const btnSair = document.getElementById('btn-sair');
    const corpoTabela = document.getElementById('corpo-tabela-produtos');
    const painelIdDidatico = document.getElementById('painel-id-didatico');
    const mensagem = document.getElementById('mensagem');

    // Elementos do modal de fornecedores
    const btnAbrirModalFornecedores = document.getElementById('btn-abrir-modal-fornecedores');
    const modalFornecedores = document.getElementById('modal-fornecedores');
    const btnFecharModalFornecedores = document.getElementById('btn-fechar-modal-fornecedores');
    const btnFornecedoresAtivos = document.getElementById('btn-fornecedores-ativos');
    const btnFornecedoresInativos = document.getElementById('btn-fornecedores-inativos');
    const contadorFornecedores = document.getElementById('contador-fornecedores');
    const mensagemModalFornecedores = document.getElementById('mensagem-modal-fornecedores');
    const corpoTabelaFornecedores = document.getElementById('corpo-tabela-fornecedores');

    // Elementos do modal de verificação de validade
    const btnAbrirModalValidade = document.getElementById('btn-abrir-modal-validade');
    const modalValidade = document.getElementById('modal-validade');
    const btnFecharModalValidade = document.getElementById('btn-fechar-modal-validade');
    const btnValidadeTodos = document.getElementById('btn-validade-todos');
    const btnValidadeVermelho = document.getElementById('btn-validade-vermelho');
    const btnValidadeAmarelo = document.getElementById('btn-validade-amarelo');
    const btnValidadeVerde = document.getElementById('btn-validade-verde');
    const selectFiltroEstoqueValidade = document.getElementById('select-filtro-estoque-validade');
    const resumoValidadeVerde = document.getElementById('resumo-validade-verde');
    const resumoValidadeAmarelo = document.getElementById('resumo-validade-amarelo');
    const resumoValidadeVermelho = document.getElementById('resumo-validade-vermelho');
    const contadorValidade = document.getElementById('contador-validade');
    const mensagemModalValidade = document.getElementById('mensagem-modal-validade');
    const corpoTabelaValidade = document.getElementById('corpo-tabela-validade');

    const IMAGEM_PADRAO = 'https://placehold.co/80x80/e2e8f0/334155?text=Sem+Img';

    let produtosCache = [];
    let alternandoId = null;

    let fornecedoresCache = [];
    let filtroFornecedorAtual = 'ativos'; // 'ativos' | 'inativos'
    let alternandoFornecedorId = null;

    let itensValidadeCache = [];
    let filtroValidadeAtual = 'todos'; // 'todos' | 'vermelho' | 'amarelo' | 'verde'
    let filtroEstoqueValidadeAtual = 'com-estoque'; // 'com-estoque' | 'todos-lotes'

    function obterClienteSupabase() {
        if (typeof _supabase !== 'undefined' && _supabase) {
            return _supabase;
        }
        return null;
    }

    function obterUsuarioLogado() {
        try {
            const raw = localStorage.getItem('usuarioLogado');
            if (!raw) return null;
            return JSON.parse(raw);
        } catch (err) {
            console.error('Erro ao ler usuarioLogado:', err);
            return null;
        }
    }

    function exibirMensagem(texto, cor = '#b91c1c') {
        if (!mensagem) return;
        mensagem.textContent = texto;
        mensagem.style.color = cor;
    }

    function exibirMensagemModal(texto, cor = '#b91c1c') {
        if (!mensagemModalFornecedores) return;
        mensagemModalFornecedores.textContent = texto;
        mensagemModalFornecedores.style.color = cor;
    }

    function exibirMensagemValidade(texto, cor = '#b91c1c') {
        if (!mensagemModalValidade) return;
        mensagemModalValidade.textContent = texto;
        mensagemModalValidade.style.color = cor;
    }

    function formatarMoeda(valor) {
        const num = Number(valor);
        if (Number.isNaN(num)) return 'R$ 0,00';
        return num.toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
    }

    function formatarData(dataIso) {
        if (!dataIso) return '—';
        const partes = String(dataIso).slice(0, 10).split('-');
        if (partes.length === 3) {
            return `${partes[2]}/${partes[1]}/${partes[0]}`;
        }
        return dataIso;
    }

    // Calcula diferença em dias entre data de validade (YYYY-MM-DD) e a data atual local
    function calcularDiasParaVencer(validadeIso) {
        if (!validadeIso) return null;
        const partes = String(validadeIso).slice(0, 10).split('-');
        if (partes.length !== 3) return null;

        const ano = Number(partes[0]);
        const mes = Number(partes[1]) - 1;
        const dia = Number(partes[2]);

        const dataValidadeUtc = Date.UTC(ano, mes, dia);
        const hoje = new Date();
        const hojeUtc = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());

        return Math.round((dataValidadeUtc - hojeUtc) / (1000 * 60 * 60 * 24));
    }

    // Classifica o produto/lote em:
    // - 'vermelho': dias < 0 ("Vermelho - Fora da Validade")
    // - 'amarelo': 0 <= dias <= 15 ("Amarelo - Requer atenção")
    // - 'verde': dias > 15 ("Verde - Tá tudo Ok")
    function classificarAlertaValidade(dias, quantidadeEstoque) {
        const temEstoque = Number(quantidadeEstoque ?? 0) > 0;

        if (dias < 0) {
            return {
                nivel: 'vermelho',
                rotulo: temEstoque
                    ? 'Vermelho - Fora da Validade (Retirar do estoque!)'
                    : 'Vermelho - Fora da Validade',
                classeAlerta: 'alerta-vermelho'
            };
        }
        if (dias <= 15) {
            return {
                nivel: 'amarelo',
                rotulo: 'Amarelo - Requer atenção',
                classeAlerta: 'alerta-amarelo'
            };
        }
        return {
            nivel: 'verde',
            rotulo: 'Verde - Tá tudo Ok',
            classeAlerta: 'alerta-verde'
        };
    }

    // Normaliza coluna 'status' (bool): se vier null/undefined em registro antigo, considera true (Ativo)
    function normalizarStatus(valorStatus) {
        if (valorStatus === false || valorStatus === 'false' || valorStatus === 0) {
            return false;
        }
        return true;
    }

    function obterIdFornecedor(fornecedorObj) {
        if (!fornecedorObj) return null;
        return fornecedorObj.id_fornecedor ?? null;
    }

    function obterNomeFornecedor(fornecedorObj) {
        if (!fornecedorObj) return '—';
        return fornecedorObj.nome || '—';
    }

    function obterContatoFornecedor(fornecedorObj) {
        if (!fornecedorObj) return '—';
        const partes = [
            fornecedorObj.fone,
            fornecedorObj.email,
            fornecedorObj.cnpj
        ].filter((v) => v !== null && v !== undefined && String(v).trim() !== '');

        return partes.length > 0 ? partes.join(' • ') : '—';
    }

    // PASSO 0 (Segurança): Garante que apenas usuário com perfil 'admin' acesse admin.html
    const usuario = obterUsuarioLogado();
    if (!usuario) {
        window.location.href = 'login.html';
        return;
    }

    const perfil = String(usuario.perfil || '').trim().toLowerCase();
    if (perfil !== 'admin') {
        window.location.href = 'compras.html';
        return;
    }

    if (infoAdmin) {
        const nomeExibicao = usuario.nome || usuario.login || 'Administrador';
        infoAdmin.textContent = `Administrador: ${nomeExibicao} (perfil: admin)`;
    }

    if (btnSair) {
        btnSair.addEventListener('click', () => {
            localStorage.removeItem('usuarioLogado');
            window.location.href = 'login.html';
        });
    }

    function prepararAtualizacaoPorId(produtoObj) {
        const idProduto = produtoObj.id_produto;

        try {
            localStorage.setItem('idProdutoSelecionado', String(idProduto));
        } catch (err) {
            console.warn('Não foi possível salvar idProdutoSelecionado:', err);
        }

        const urlDestino = `atualizar.html?id=${encodeURIComponent(idProduto)}`;

        if (painelIdDidatico) {
            painelIdDidatico.innerHTML =
                `ID capturado: <strong>${idProduto}</strong> (${produtoObj.produto}) → ` +
                `Redirecionando para <code>${urlDestino}</code>...`;
        }

        window.location.href = urlDestino;
    }

    // Atualiza apenas a coluna 'status' (bool) na tabela 'produtos' (sem executar DELETE)
    async function alternarStatusProduto(produtoObj) {
        const cliente = obterClienteSupabase();
        if (!cliente) {
            exibirMensagem('Conexão com o banco não inicializada.');
            return;
        }

        const idNum = Number(produtoObj.id_produto);
        if (!idNum || alternandoId === idNum) return;

        const statusAtual = normalizarStatus(produtoObj.status);
        const novoStatus = !statusAtual;

        alternandoId = idNum;
        exibirMensagem('');
        renderizarTabela();

        try {
            const { error } = await cliente
                .from('produtos')
                .update({ status: novoStatus })
                .eq('id_produto', idNum);

            if (error) {
                console.error('Erro ao atualizar status do produto:', error);
                exibirMensagem('Erro ao atualizar status: ' + error.message);
                return;
            }

            produtosCache = produtosCache.map((item) => {
                if (Number(item.id_produto) === idNum) {
                    return { ...item, status: novoStatus };
                }
                return item;
            });

            const rotuloNovo = novoStatus ? 'Ativo' : 'Inativo';

            if (painelIdDidatico) {
                painelIdDidatico.innerHTML =
                    `Produto <strong>#${idNum}</strong> (${produtoObj.produto}) atualizado via ` +
                    `<code>UPDATE produtos SET status = ${novoStatus}</code> → Status atual: <strong>${rotuloNovo}</strong>.`;
            }

            exibirMensagem(
                `Produto "${produtoObj.produto}" (#${idNum}) agora está ${rotuloNovo}.`,
                '#15803d'
            );
        } catch (err) {
            console.error('Erro inesperado ao atualizar status:', err);
            exibirMensagem('Erro inesperado ao atualizar o status do produto.');
        } finally {
            alternandoId = null;
            renderizarTabela();
        }
    }

    function criarLinhaProduto(item) {
        const tr = document.createElement('tr');
        const idProd = Number(item.id_produto);
        const isAtivo = normalizarStatus(item.status);
        const estaSalvando = alternandoId === idProd;

        tr.dataset.idProduto = idProd;

        const rotuloStatus = isAtivo ? 'Ativo' : 'Inativo';
        const classeBadge = isAtivo ? 'badge-ativo' : 'badge-inativo';
        const classeBotaoStatus = isAtivo ? 'btn-status-ativo' : 'btn-status-inativo';

        tr.innerHTML = `
            <td><strong>#${item.id_produto}</strong></td>
            <td>${item.produto || '—'}</td>
            <td>${item.quantidade ?? 0}</td>
            <td>${item.lote ?? '—'}</td>
            <td>${formatarData(item.validade)}</td>
            <td>${formatarMoeda(item.preco)}</td>
            <td>${item.id_fornecedor ?? '—'}</td>
            <td><span class="badge-status ${classeBadge}">${rotuloStatus}</span></td>
            <td class="celula-acoes">
                <button type="button" class="btn-acao btn-atualizar" data-id="${item.id_produto}">
                    Atualizar
                </button>
                <button type="button" class="btn-acao btn-status ${classeBotaoStatus}" data-id="${item.id_produto}" ${estaSalvando ? 'disabled' : ''}>
                    ${estaSalvando ? 'Salvando...' : rotuloStatus}
                </button>
            </td>
        `;

        const btnAtualizar = tr.querySelector('.btn-atualizar');
        btnAtualizar.addEventListener('click', () => {
            prepararAtualizacaoPorId(item);
        });

        const btnStatus = tr.querySelector('.btn-status');
        btnStatus.addEventListener('click', () => {
            alternarStatusProduto(item);
        });

        return tr;
    }

    function renderizarTabela() {
        if (!corpoTabela) return;

        corpoTabela.innerHTML = '';

        if (!produtosCache || produtosCache.length === 0) {
            corpoTabela.innerHTML = '<tr><td colspan="9" class="tabela-vazia">Nenhum produto cadastrado na tabela produtos.</td></tr>';
            return;
        }

        produtosCache.forEach((item) => {
            corpoTabela.appendChild(criarLinhaProduto(item));
        });
    }

    async function carregarProdutosTabela() {
        if (!corpoTabela) return;

        const cliente = obterClienteSupabase();
        if (!cliente) {
            corpoTabela.innerHTML = '<tr><td colspan="9" class="tabela-vazia">Conexão com o banco não inicializada.</td></tr>';
            exibirMensagem('Verifique js/conectar.js e o SDK do Supabase.');
            return;
        }

        try {
            const { data, error } = await cliente
                .from('produtos')
                .select('id_produto, produto, quantidade, lote, validade, id_fornecedor, preco, status')
                .order('id_produto', { ascending: true });

            if (error) {
                console.error('Erro ao buscar produtos:', error);
                corpoTabela.innerHTML = '<tr><td colspan="9" class="tabela-vazia">Erro ao carregar produtos.</td></tr>';
                exibirMensagem('Erro ao buscar produtos: ' + error.message);
                return;
            }

            produtosCache = data || [];
            renderizarTabela();
        } catch (err) {
            console.error('Erro inesperado ao carregar tabela:', err);
            corpoTabela.innerHTML = '<tr><td colspan="9" class="tabela-vazia">Erro inesperado ao carregar produtos.</td></tr>';
        }
    }

    // --- Modal de Fornecedores (tabela 'fornecedor') ---

    function atualizarBotoesFiltroFornecedor() {
        if (btnFornecedoresAtivos) {
            btnFornecedoresAtivos.classList.toggle('ativo', filtroFornecedorAtual === 'ativos');
        }
        if (btnFornecedoresInativos) {
            btnFornecedoresInativos.classList.toggle('ativo', filtroFornecedorAtual === 'inativos');
        }
    }

    async function alternarStatusFornecedor(fornecedorObj) {
        const cliente = obterClienteSupabase();
        if (!cliente) {
            exibirMensagemModal('Conexão com o banco não inicializada.');
            return;
        }

        const idBruto = obterIdFornecedor(fornecedorObj);
        if (idBruto === null || idBruto === undefined) {
            exibirMensagemModal('Não foi possível identificar o id_fornecedor.');
            return;
        }

        const idNum = Number(idBruto);
        const filtroId = Number.isNaN(idNum) ? idBruto : idNum;
        const idComparacao = String(idBruto);

        if (alternandoFornecedorId === idComparacao) return;

        const statusAtual = normalizarStatus(fornecedorObj.status);
        const novoStatus = !statusAtual;
        const nomeExibicao = obterNomeFornecedor(fornecedorObj);

        alternandoFornecedorId = idComparacao;
        exibirMensagemModal('');
        renderizarListaFornecedores();

        try {
            const { error } = await cliente
                .from('fornecedor')
                .update({ status: novoStatus })
                .eq('id_fornecedor', filtroId);

            if (error) {
                console.error('Erro ao atualizar status do fornecedor:', error);
                exibirMensagemModal('Erro ao atualizar status: ' + error.message);
                return;
            }

            fornecedoresCache = fornecedoresCache.map((item) => {
                if (String(obterIdFornecedor(item)) === idComparacao) {
                    return { ...item, status: novoStatus };
                }
                return item;
            });

            const rotuloNovo = novoStatus ? 'Ativo' : 'Inativo';
            exibirMensagemModal(
                `Fornecedor "${nomeExibicao}" (#${idBruto}) agora está ${rotuloNovo}.`,
                '#15803d'
            );
        } catch (err) {
            console.error('Erro inesperado ao atualizar status do fornecedor:', err);
            exibirMensagemModal('Erro inesperado ao atualizar status do fornecedor.');
        } finally {
            alternandoFornecedorId = null;
            renderizarListaFornecedores();
        }
    }

    function criarLinhaFornecedor(fornecedorObj) {
        const tr = document.createElement('tr');
        const idBruto = obterIdFornecedor(fornecedorObj);
        const isAtivo = normalizarStatus(fornecedorObj.status);
        const estaSalvando = alternandoFornecedorId === String(idBruto);

        const rotuloStatus = isAtivo ? 'Ativo' : 'Inativo';
        const rotuloAcao = isAtivo ? 'Inativar' : 'Ativar';
        const classeBadge = isAtivo ? 'badge-ativo' : 'badge-inativo';
        const classeBotao = isAtivo ? 'btn-status-inativo' : 'btn-status-ativo';

        tr.innerHTML = `
            <td><strong>#${idBruto ?? '—'}</strong></td>
            <td>${obterNomeFornecedor(fornecedorObj)}</td>
            <td>${obterContatoFornecedor(fornecedorObj)}</td>
            <td><span class="badge-status ${classeBadge}">${rotuloStatus}</span></td>
            <td>
                <button
                    type="button"
                    class="btn-acao ${classeBotao}"
                    ${estaSalvando ? 'disabled' : ''}
                >
                    ${estaSalvando ? 'Salvando...' : rotuloAcao}
                </button>
            </td>
        `;

        const btnAcao = tr.querySelector('button');
        btnAcao.addEventListener('click', () => {
            alternarStatusFornecedor(fornecedorObj);
        });

        return tr;
    }

    function renderizarListaFornecedores() {
        atualizarBotoesFiltroFornecedor();

        if (!corpoTabelaFornecedores) return;

        const filtrados = fornecedoresCache.filter((item) => {
            const ativo = normalizarStatus(item.status);
            return filtroFornecedorAtual === 'ativos' ? ativo : !ativo;
        });

        if (contadorFornecedores) {
            const rotuloFiltro = filtroFornecedorAtual === 'ativos' ? 'ativo(s)' : 'inativo(s)';
            contadorFornecedores.textContent = `${filtrados.length} fornecedor(es) ${rotuloFiltro}`;
        }

        corpoTabelaFornecedores.innerHTML = '';

        if (filtrados.length === 0) {
            const vazioMsg =
                filtroFornecedorAtual === 'ativos'
                    ? 'Nenhum fornecedor ativo encontrado.'
                    : 'Nenhum fornecedor inativo encontrado.';
            corpoTabelaFornecedores.innerHTML = `<tr><td colspan="5" class="tabela-vazia">${vazioMsg}</td></tr>`;
            return;
        }

        filtrados.forEach((fornecedorObj) => {
            corpoTabelaFornecedores.appendChild(criarLinhaFornecedor(fornecedorObj));
        });
    }

    async function carregarFornecedoresModal() {
        if (!corpoTabelaFornecedores) return;

        const cliente = obterClienteSupabase();
        if (!cliente) {
            corpoTabelaFornecedores.innerHTML =
                '<tr><td colspan="5" class="tabela-vazia">Conexão com o banco não inicializada.</td></tr>';
            exibirMensagemModal('Verifique js/conectar.js e o SDK do Supabase.');
            return;
        }

        corpoTabelaFornecedores.innerHTML =
            '<tr><td colspan="5" class="tabela-vazia">Carregando fornecedores...</td></tr>';

        try {
            const { data, error } = await cliente
                .from('fornecedor')
                .select('id_fornecedor, nome, email, cnpj, fone, status')
                .order('id_fornecedor', { ascending: true });

            if (error) {
                console.error('Erro ao buscar fornecedores:', error);
                corpoTabelaFornecedores.innerHTML =
                    '<tr><td colspan="5" class="tabela-vazia">Erro ao carregar fornecedores.</td></tr>';
                exibirMensagemModal('Erro ao buscar fornecedores: ' + error.message);
                return;
            }

            fornecedoresCache = Array.isArray(data) ? data : [];
            renderizarListaFornecedores();
        } catch (err) {
            console.error('Erro inesperado ao carregar fornecedores:', err);
            corpoTabelaFornecedores.innerHTML =
                '<tr><td colspan="5" class="tabela-vazia">Erro inesperado ao carregar fornecedores.</td></tr>';
            exibirMensagemModal('Erro inesperado ao carregar fornecedores.');
        }
    }

    function abrirModalFornecedores() {
        if (!modalFornecedores) return;
        filtroFornecedorAtual = 'ativos';
        exibirMensagemModal('');
        modalFornecedores.classList.remove('oculto');
        carregarFornecedoresModal();
    }

    function fecharModalFornecedores() {
        if (!modalFornecedores) return;
        modalFornecedores.classList.add('oculto');
        exibirMensagemModal('');
    }

    // --- Modal de Verificação de Validade (Lote + Estoque + Vendas) ---

    function obterItensValidadePorEstoque() {
        if (filtroEstoqueValidadeAtual === 'com-estoque') {
            return itensValidadeCache.filter((item) => Number(item.quantidade ?? 0) > 0);
        }
        return itensValidadeCache;
    }

    function atualizarBotoesFiltroValidade() {
        if (btnValidadeTodos) {
            btnValidadeTodos.classList.toggle('ativo', filtroValidadeAtual === 'todos');
        }
        if (btnValidadeVermelho) {
            btnValidadeVermelho.classList.toggle('ativo', filtroValidadeAtual === 'vermelho');
        }
        if (btnValidadeAmarelo) {
            btnValidadeAmarelo.classList.toggle('ativo', filtroValidadeAtual === 'amarelo');
        }
        if (btnValidadeVerde) {
            btnValidadeVerde.classList.toggle('ativo', filtroValidadeAtual === 'verde');
        }
    }

    function atualizarResumoAlertasValidade(baseEstoque) {
        let qtdVerde = 0;
        let qtdAmarelo = 0;
        let qtdVermelho = 0;

        baseEstoque.forEach((item) => {
            if (item.alerta.nivel === 'verde') qtdVerde += 1;
            else if (item.alerta.nivel === 'amarelo') qtdAmarelo += 1;
            else if (item.alerta.nivel === 'vermelho') qtdVermelho += 1;
        });

        if (resumoValidadeVerde) {
            resumoValidadeVerde.textContent = `Verde - Tá tudo Ok: ${qtdVerde}`;
        }
        if (resumoValidadeAmarelo) {
            resumoValidadeAmarelo.textContent = `Amarelo - Requer atenção: ${qtdAmarelo}`;
        }
        if (resumoValidadeVermelho) {
            resumoValidadeVermelho.textContent = `Vermelho - Fora da Validade: ${qtdVermelho}`;
        }
    }

    function formatarDiasValidade(dias) {
        if (dias === null || dias === undefined) return '—';
        if (dias < 0) return `${dias} d (vencido)`;
        if (dias === 0) return 'Hoje (0 d)';
        return `${dias} d`;
    }

    function formatarLoteExibicao(lote) {
        if (lote === null || lote === undefined || String(lote).trim() === '') {
            return 'Sem lote';
        }
        return `Lote #${lote}`;
    }

    function criarLinhaValidade(item) {
        const tr = document.createElement('tr');
        const srcImg = item.imagem && String(item.imagem).trim() !== ''
            ? String(item.imagem).trim()
            : IMAGEM_PADRAO;

        const qtdEstoque = Number(item.quantidade ?? 0);
        const temEstoque = qtdEstoque > 0;
        const classeEstoque = temEstoque ? 'pill-estoque-ok' : 'pill-estoque-zerado';
        const rotuloEstoque = temEstoque ? `Estoque: ${qtdEstoque} un.` : 'Estoque: 0 un. (Zerado)';

        const badgeProdutoInativo = !item.produto_ativo
            ? '<span class="tag-produto-inativo">Produto Inativo</span>'
            : '';

        tr.innerHTML = `
            <td><strong>#${item.id_produto}</strong></td>
            <td>
                <div class="produto-validade-celula">
                    <img class="miniatura-validade" src="${srcImg}" alt="${item.produto || 'Produto'}">
                    <div class="produto-validade-nome">
                        <span>${item.produto || '—'}</span>
                        ${badgeProdutoInativo}
                    </div>
                </div>
            </td>
            <td><span class="badge-lote">${formatarLoteExibicao(item.lote)}</span></td>
            <td>${item.fornecedor_nome || '—'}</td>
            <td>
                <div class="estoque-validade-box">
                    <span class="${classeEstoque}">${rotuloEstoque}</span>
                    <span class="subinfo-vendas-lote">Vendidos: ${item.total_vendido} un.</span>
                </div>
            </td>
            <td>${formatarData(item.data_validade)}</td>
            <td><strong>${formatarDiasValidade(item.dias_para_vencer)}</strong></td>
            <td>
                <span class="alerta-validade ${item.alerta.classeAlerta}">
                    ${item.alerta.rotulo}
                </span>
            </td>
        `;

        const imgEl = tr.querySelector('.miniatura-validade');
        if (imgEl) {
            imgEl.addEventListener('error', () => {
                if (imgEl.src !== IMAGEM_PADRAO) {
                    imgEl.src = IMAGEM_PADRAO;
                }
            });
        }

        return tr;
    }

    function renderizarTabelaValidade() {
        atualizarBotoesFiltroValidade();

        const baseEstoque = obterItensValidadePorEstoque();
        atualizarResumoAlertasValidade(baseEstoque);

        if (!corpoTabelaValidade) return;

        const filtrados = baseEstoque.filter((item) => {
            if (filtroValidadeAtual === 'todos') return true;
            return item.alerta.nivel === filtroValidadeAtual;
        });

        if (contadorValidade) {
            contadorValidade.textContent = `${filtrados.length} lote(s)`;
        }

        corpoTabelaValidade.innerHTML = '';

        if (filtrados.length === 0) {
            corpoTabelaValidade.innerHTML =
                '<tr><td colspan="8" class="tabela-vazia">Nenhum lote encontrado para os filtros selecionados.</td></tr>';
            return;
        }

        filtrados.forEach((item) => {
            corpoTabelaValidade.appendChild(criarLinhaValidade(item));
        });
    }

    async function carregarValidadeProdutosModal() {
        if (!corpoTabelaValidade) return;

        const cliente = obterClienteSupabase();
        if (!cliente) {
            corpoTabelaValidade.innerHTML =
                '<tr><td colspan="8" class="tabela-vazia">Conexão com o banco não inicializada.</td></tr>';
            exibirMensagemValidade('Verifique js/conectar.js e o SDK do Supabase.');
            return;
        }

        corpoTabelaValidade.innerHTML =
            '<tr><td colspan="8" class="tabela-vazia">Carregando lotes, estoque e validade...</td></tr>';

        try {
            // Busca todos os produtos com validade preenchida para cruzar lote, estoque e vendas
            const { data: produtosData, error: erroProdutos } = await cliente
                .from('produtos')
                .select('id_produto, produto, imagem, lote, quantidade, validade, id_fornecedor, status')
                .not('validade', 'is', null)
                .order('validade', { ascending: true })
                .order('produto', { ascending: true });

            if (erroProdutos) {
                console.error('Erro ao buscar produtos para validade:', erroProdutos);
                corpoTabelaValidade.innerHTML =
                    '<tr><td colspan="8" class="tabela-vazia">Erro ao carregar validade dos produtos.</td></tr>';
                exibirMensagemValidade('Erro ao consultar produtos: ' + erroProdutos.message);
                return;
            }

            const listaProdutos = Array.isArray(produtosData) ? produtosData : [];
            const idsProdutos = listaProdutos
                .map((p) => Number(p.id_produto))
                .filter((id) => !Number.isNaN(id));

            const idsFornecedores = [
                ...new Set(
                    listaProdutos
                        .map((p) => p.id_fornecedor)
                        .filter((id) => id !== null && id !== undefined)
                )
            ];

            const mapaFornecedores = new Map();
            if (idsFornecedores.length > 0) {
                const { data: fornecedoresData, error: erroFornecedores } = await cliente
                    .from('fornecedor')
                    .select('id_fornecedor, nome')
                    .in('id_fornecedor', idsFornecedores);

                if (erroFornecedores) {
                    console.warn('Aviso ao buscar fornecedores para validade:', erroFornecedores);
                } else {
                    (fornecedoresData || []).forEach((f) => {
                        mapaFornecedores.set(Number(f.id_fornecedor), f.nome);
                    });
                }
            }

            // Consulta vendas para somar quantidade vendida por id_produto
            const mapaVendasPorProduto = new Map();
            if (idsProdutos.length > 0) {
                const { data: vendasData, error: erroVendas } = await cliente
                    .from('vendas')
                    .select('id_produto, quantidade')
                    .in('id_produto', idsProdutos);

                if (erroVendas) {
                    console.warn('Aviso ao buscar vendas para validade:', erroVendas);
                } else {
                    (vendasData || []).forEach((v) => {
                        const idProd = Number(v.id_produto);
                        const qtdVenda = Number(v.quantidade ?? 0);
                        const atual = mapaVendasPorProduto.get(idProd) || 0;
                        mapaVendasPorProduto.set(idProd, atual + (Number.isNaN(qtdVenda) ? 0 : qtdVenda));
                    });
                }
            }

            itensValidadeCache = listaProdutos
                .map((p) => {
                    const dias = calcularDiasParaVencer(p.validade);
                    if (dias === null) return null;

                    const idProdNum = Number(p.id_produto);
                    const qtdEstoque = Number(p.quantidade ?? 0);
                    const alerta = classificarAlertaValidade(dias, qtdEstoque);
                    const nomeFornecedor =
                        p.id_fornecedor !== null && p.id_fornecedor !== undefined
                            ? mapaFornecedores.get(Number(p.id_fornecedor)) || `Fornecedor #${p.id_fornecedor}`
                            : 'Sem fornecedor';

                    return {
                        id_produto: p.id_produto,
                        produto: p.produto,
                        imagem: p.imagem,
                        lote: p.lote,
                        quantidade: qtdEstoque,
                        total_vendido: mapaVendasPorProduto.get(idProdNum) || 0,
                        produto_ativo: normalizarStatus(p.status),
                        data_validade: p.validade,
                        dias_para_vencer: dias,
                        alerta,
                        fornecedor_nome: nomeFornecedor
                    };
                })
                .filter(Boolean)
                .sort((a, b) => {
                    if (a.dias_para_vencer !== b.dias_para_vencer) {
                        return a.dias_para_vencer - b.dias_para_vencer;
                    }
                    return String(a.produto || '').localeCompare(String(b.produto || ''));
                });

            renderizarTabelaValidade();
        } catch (err) {
            console.error('Erro inesperado ao verificar validade:', err);
            corpoTabelaValidade.innerHTML =
                '<tr><td colspan="8" class="tabela-vazia">Erro inesperado ao verificar validade.</td></tr>';
            exibirMensagemValidade('Erro inesperado ao verificar validade.');
        }
    }

    function abrirModalValidade() {
        if (!modalValidade) return;
        filtroValidadeAtual = 'todos';
        filtroEstoqueValidadeAtual = 'com-estoque';
        if (selectFiltroEstoqueValidade) {
            selectFiltroEstoqueValidade.value = 'com-estoque';
        }
        exibirMensagemValidade('');
        modalValidade.classList.remove('oculto');
        carregarValidadeProdutosModal();
    }

    function fecharModalValidade() {
        if (!modalValidade) return;
        modalValidade.classList.add('oculto');
        exibirMensagemValidade('');
    }

    if (btnAbrirModalFornecedores) {
        btnAbrirModalFornecedores.addEventListener('click', abrirModalFornecedores);
    }

    if (btnFecharModalFornecedores) {
        btnFecharModalFornecedores.addEventListener('click', fecharModalFornecedores);
    }

    if (modalFornecedores) {
        modalFornecedores.addEventListener('click', (event) => {
            if (event.target === modalFornecedores) {
                fecharModalFornecedores();
            }
        });
    }

    if (btnAbrirModalValidade) {
        btnAbrirModalValidade.addEventListener('click', abrirModalValidade);
    }

    if (btnFecharModalValidade) {
        btnFecharModalValidade.addEventListener('click', fecharModalValidade);
    }

    if (modalValidade) {
        modalValidade.addEventListener('click', (event) => {
            if (event.target === modalValidade) {
                fecharModalValidade();
            }
        });
    }

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            if (modalValidade && !modalValidade.classList.contains('oculto')) {
                fecharModalValidade();
            }
            if (modalFornecedores && !modalFornecedores.classList.contains('oculto')) {
                fecharModalFornecedores();
            }
        }
    });

    if (btnFornecedoresAtivos) {
        btnFornecedoresAtivos.addEventListener('click', () => {
            filtroFornecedorAtual = 'ativos';
            exibirMensagemModal('');
            renderizarListaFornecedores();
        });
    }

    if (btnFornecedoresInativos) {
        btnFornecedoresInativos.addEventListener('click', () => {
            filtroFornecedorAtual = 'inativos';
            exibirMensagemModal('');
            renderizarListaFornecedores();
        });
    }

    if (btnValidadeTodos) {
        btnValidadeTodos.addEventListener('click', () => {
            filtroValidadeAtual = 'todos';
            exibirMensagemValidade('');
            renderizarTabelaValidade();
        });
    }

    if (btnValidadeVermelho) {
        btnValidadeVermelho.addEventListener('click', () => {
            filtroValidadeAtual = 'vermelho';
            exibirMensagemValidade('');
            renderizarTabelaValidade();
        });
    }

    if (btnValidadeAmarelo) {
        btnValidadeAmarelo.addEventListener('click', () => {
            filtroValidadeAtual = 'amarelo';
            exibirMensagemValidade('');
            renderizarTabelaValidade();
        });
    }

    if (btnValidadeVerde) {
        btnValidadeVerde.addEventListener('click', () => {
            filtroValidadeAtual = 'verde';
            exibirMensagemValidade('');
            renderizarTabelaValidade();
        });
    }

    if (selectFiltroEstoqueValidade) {
        selectFiltroEstoqueValidade.addEventListener('change', (event) => {
            filtroEstoqueValidadeAtual = event.target.value;
            exibirMensagemValidade('');
            renderizarTabelaValidade();
        });
    }

    carregarProdutosTabela();
});
