// js/compras.js
// Loja virtual com filtro em tempo real (LIKE / ILIKE), ocultação de produtos inativos (status === false),
// cupom de desconto opcional, forma de pagamento (cartão ou pix com 10% acumulável),
// carrinho de compras, registro de pedidos na tabela 'vendas', baixa em 'produtos'
// e histórico do usuário com paginação de 5 em 5 itens (substituindo por página)

document.addEventListener('DOMContentLoaded', () => {
    const boasVindas = document.getElementById('boas-vindas-usuario');
    const btnSair = document.getElementById('btn-sair');
    const inputPesquisa = document.getElementById('input-pesquisa-produto');
    const btnLimparPesquisa = document.getElementById('btn-limpar-pesquisa');
    const btnFiltroTodos = document.getElementById('btn-filtro-todos');
    const btnFiltroEstoque = document.getElementById('btn-filtro-estoque');
    const contadorResultados = document.getElementById('contador-resultados');
    const gridCompras = document.getElementById('grid-compras');
    const listaMinhasCompras = document.getElementById('lista-minhas-compras');
    const btnAtualizarHistorico = document.getElementById('btn-atualizar-historico');
    const paginacaoHistorico = document.getElementById('paginacao-historico');
    const contadorHistorico = document.getElementById('contador-historico');
    const indicadorPaginaHistorico = document.getElementById('indicador-pagina-historico');
    const btnPaginaAnteriorCompras = document.getElementById('btn-pagina-anterior-compras');
    const btnProximaPaginaCompras = document.getElementById('btn-proxima-pagina-compras');
    const itensCarrinhoEl = document.getElementById('itens-carrinho');

    // Elementos de cupom de desconto
    const checkPossuiCupom = document.getElementById('check-possui-cupom');
    const areaCampoCupom = document.getElementById('area-campo-cupom');
    const inputCupom = document.getElementById('input-cupom');
    const btnAplicarCupom = document.getElementById('btn-aplicar-cupom');
    const feedbackCupom = document.getElementById('feedback-cupom');

    // Forma de pagamento
    const selectFormaPagamento = document.getElementById('select-forma-pagamento');

    // Resumo de valores
    const totalItensEl = document.getElementById('total-itens');
    const subtotalValorEl = document.getElementById('subtotal-valor');
    const linhaDescontoCupom = document.getElementById('linha-desconto-cupom');
    const codigoCupomAplicadoEl = document.getElementById('codigo-cupom-aplicado');
    const valorDescontoCupomEl = document.getElementById('valor-desconto-cupom');
    const linhaDescontoPix = document.getElementById('linha-desconto-pix');
    const valorDescontoPixEl = document.getElementById('valor-desconto-pix');
    const totalValorEl = document.getElementById('total-valor');
    const btnFinalizar =
        document.getElementById('btn-finalizar-compra') ||
        document.getElementById('btn-finalizar') ||
        document.querySelector('button[id*="finalizar"]');
    const mensagem = document.getElementById('mensagem');

    const IMAGEM_PADRAO = 'https://placehold.co/400x300/e2e8f0/334155?text=Sem+Imagem';
    const DESCONTO_PIX_PERCENTUAL = 10;
    const ITENS_POR_PAGINA_HISTORICO = 5;

    // Cupons válidos para teste e aula (percentual de desconto)
    const CUPONS_VALIDOS = {
        ESTOQUE10: { percentual: 10, descricao: '10% de desconto' },
        BEMVINDO15: { percentual: 15, descricao: '15% de desconto' },
        VIP20: { percentual: 20, descricao: '20% de desconto' }
    };

    let produtosCatalogo = [];
    let carrinho = []; // { id_produto, produto, preco, imagem, estoque, quantidade }
    let apenasEmEstoque = false;
    let cupomAtivo = null; // { codigo, percentual, descricao } | null
    let finalizandoCompra = false;

    // Estado da paginação do histórico de compras (5 itens por página, substituindo a cada troca)
    let historicoVendasCompleto = [];
    let mapaProdutosHistorico = new Map();
    let paginaAtualHistorico = 1;

    // Retorna true para produtos ativos (true ou null/undefined em registros antigos)
    // e false apenas quando status for explicitamente false
    function produtoEstaAtivo(item) {
        if (!item) return false;
        const st = item.status;
        if (st === false || st === 'false' || st === 0) {
            return false;
        }
        return true;
    }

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
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.id) return null;
            return parsed;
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

    function exibirFeedbackCupom(texto, cor = '#475569') {
        if (!feedbackCupom) return;
        feedbackCupom.textContent = texto;
        feedbackCupom.style.color = cor;
    }

    function formatarMoeda(valor) {
        const num = Number(valor);
        if (Number.isNaN(num)) return 'R$ 0,00';
        return num.toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
    }

    function formatarSomenteData(isoString) {
        if (!isoString) return '—';
        const data = new Date(isoString);
        if (Number.isNaN(data.getTime())) return String(isoString).slice(0, 10);
        return data.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    }

    function obterFormaPagamentoSelecionada() {
        const valor = selectFormaPagamento ? String(selectFormaPagamento.value || '').trim().toLowerCase() : 'cartao';
        return valor === 'pix' ? 'pix' : 'cartao';
    }

    function formatarFormaPagamentoLabel(forma) {
        const normalizada = String(forma || '').trim().toLowerCase();
        if (normalizada === 'pix') return 'Pix';
        if (normalizada === 'cartao') return 'Cartão';
        return 'Não informado';
    }

    const usuarioLogado = obterUsuarioLogado();
    if (!usuarioLogado) {
        window.location.href = 'login.html';
        return;
    }

    if (boasVindas) {
        const nomeExibicao = usuarioLogado.nome || usuarioLogado.login || 'Usuário';
        boasVindas.textContent = `Olá, ${nomeExibicao} (${usuarioLogado.perfil || 'user'}) — monte seu carrinho`;
    }

    if (btnSair) {
        btnSair.addEventListener('click', () => {
            localStorage.removeItem('usuarioLogado');
            window.location.href = 'login.html';
        });
    }

    function resetarCupom(limparInput = false) {
        cupomAtivo = null;
        if (limparInput && inputCupom) {
            inputCupom.value = '';
        }
        exibirFeedbackCupom('');
        renderizarCarrinho();
    }

    function resetarEstadoPosVenda() {
        carrinho = [];
        cupomAtivo = null;

        if (checkPossuiCupom) checkPossuiCupom.checked = false;
        if (areaCampoCupom) areaCampoCupom.classList.add('oculto');
        if (inputCupom) {
            inputCupom.value = '';
            inputCupom.disabled = true;
        }
        if (btnAplicarCupom) btnAplicarCupom.disabled = true;
        exibirFeedbackCupom('');

        if (selectFormaPagamento) {
            selectFormaPagamento.value = 'cartao';
        }

        if (totalItensEl) totalItensEl.textContent = '0';
        if (subtotalValorEl) subtotalValorEl.textContent = formatarMoeda(0);
        if (codigoCupomAplicadoEl) codigoCupomAplicadoEl.textContent = '';
        if (valorDescontoCupomEl) valorDescontoCupomEl.textContent = `- ${formatarMoeda(0)}`;
        if (valorDescontoPixEl) valorDescontoPixEl.textContent = `- ${formatarMoeda(0)}`;
        if (linhaDescontoCupom) linhaDescontoCupom.classList.add('oculto');
        if (linhaDescontoPix) linhaDescontoPix.classList.add('oculto');
        if (totalValorEl) totalValorEl.textContent = formatarMoeda(0);

        renderizarCarrinho();
    }

    function aplicarCupomDigitado() {
        if (!inputCupom) return;

        const codigoDigitado = inputCupom.value.trim().toUpperCase();
        if (!codigoDigitado) {
            cupomAtivo = null;
            exibirFeedbackCupom('Digite um código de cupom para aplicar.', '#b91c1c');
            renderizarCarrinho();
            return;
        }

        const configCupom = CUPONS_VALIDOS[codigoDigitado];
        if (!configCupom) {
            cupomAtivo = null;
            exibirFeedbackCupom(`Cupom "${codigoDigitado}" inválido ou expirado.`, '#b91c1c');
            renderizarCarrinho();
            return;
        }

        cupomAtivo = {
            codigo: codigoDigitado,
            percentual: configCupom.percentual,
            descricao: configCupom.descricao
        };

        inputCupom.value = codigoDigitado;
        exibirFeedbackCupom(`Cupom ${codigoDigitado} aplicado (${configCupom.descricao}).`, '#15803d');
        renderizarCarrinho();
    }

    if (checkPossuiCupom && areaCampoCupom && inputCupom && btnAplicarCupom) {
        checkPossuiCupom.addEventListener('change', () => {
            const habilitado = checkPossuiCupom.checked;

            areaCampoCupom.classList.toggle('oculto', !habilitado);
            inputCupom.disabled = !habilitado;
            btnAplicarCupom.disabled = !habilitado;

            if (habilitado) {
                inputCupom.focus();
                exibirFeedbackCupom('Cupons disponíveis para teste: ESTOQUE10, BEMVINDO15, VIP20.', '#475569');
            } else {
                resetarCupom(true);
            }
        });

        btnAplicarCupom.addEventListener('click', aplicarCupomDigitado);

        inputCupom.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                aplicarCupomDigitado();
            }
        });

        inputCupom.addEventListener('input', () => {
            if (cupomAtivo && inputCupom.value.trim().toUpperCase() !== cupomAtivo.codigo) {
                cupomAtivo = null;
                exibirFeedbackCupom('Clique em "Aplicar" para validar o novo código.', '#475569');
                renderizarCarrinho();
            }
        });
    }

    if (selectFormaPagamento) {
        selectFormaPagamento.addEventListener('change', () => {
            renderizarCarrinho();
        });
    }

    function adicionarAoCarrinho(produtoObj) {
        if (!produtoEstaAtivo(produtoObj)) {
            exibirMensagem(`"${produtoObj.produto}" está inativo e não pode ser vendido.`);
            return;
        }

        const idProd = Number(produtoObj.id_produto);
        const estoqueMax = Number(produtoObj.quantidade ?? 0);

        if (estoqueMax <= 0) {
            exibirMensagem(`"${produtoObj.produto}" está sem estoque disponível.`);
            return;
        }

        const existente = carrinho.find((item) => Number(item.id_produto) === idProd);

        if (existente) {
            if (existente.quantidade >= estoqueMax) {
                exibirMensagem(`Quantidade máxima em estoque atingida para "${produtoObj.produto}".`);
                return;
            }
            existente.quantidade += 1;
        } else {
            carrinho.push({
                id_produto: idProd,
                produto: produtoObj.produto,
                preco: Number(produtoObj.preco ?? 0),
                imagem: produtoObj.imagem,
                estoque: estoqueMax,
                quantidade: 1
            });
        }

        exibirMensagem('');
        renderizarCarrinho();
    }

    function alterarQuantidade(idProd, delta) {
        const idx = carrinho.findIndex((item) => Number(item.id_produto) === Number(idProd));
        if (idx === -1) return;

        const item = carrinho[idx];
        const novaQtd = item.quantidade + delta;

        if (novaQtd <= 0) {
            carrinho.splice(idx, 1);
        } else if (novaQtd > item.estoque) {
            exibirMensagem(`Só há ${item.estoque} unidade(s) de "${item.produto}" em estoque.`);
            return;
        } else {
            item.quantidade = novaQtd;
        }

        exibirMensagem('');
        renderizarCarrinho();
    }

    function removerDoCarrinho(idProd) {
        carrinho = carrinho.filter((item) => Number(item.id_produto) !== Number(idProd));
        renderizarCarrinho();
    }

    function calcularTotais(somaSubtotal) {
        const percCupom = cupomAtivo ? Number(cupomAtivo.percentual) : 0;
        const descontoCupom = somaSubtotal * (percCupom / 100);
        const aposCupom = Math.max(0, somaSubtotal - descontoCupom);

        const formaPag = obterFormaPagamentoSelecionada();
        const descontoPix = formaPag === 'pix'
            ? aposCupom * (DESCONTO_PIX_PERCENTUAL / 100)
            : 0;

        const valorFinal = Math.max(0, aposCupom - descontoPix);

        return {
            subtotal: somaSubtotal,
            descontoCupom,
            descontoPix,
            valorFinal,
            formaPagamento: formaPag
        };
    }

    function renderizarCarrinho() {
        if (!itensCarrinhoEl) return;

        if (carrinho.length === 0) {
            itensCarrinhoEl.innerHTML = '<p class="carrinho-vazio">Seu carrinho está vazio.</p>';
            if (totalItensEl) totalItensEl.textContent = '0';
            if (subtotalValorEl) subtotalValorEl.textContent = formatarMoeda(0);
            if (linhaDescontoCupom) linhaDescontoCupom.classList.add('oculto');
            if (linhaDescontoPix) linhaDescontoPix.classList.add('oculto');
            if (totalValorEl) totalValorEl.textContent = formatarMoeda(0);
            if (btnFinalizar) btnFinalizar.disabled = true;
            return;
        }

        itensCarrinhoEl.innerHTML = '';

        let somaItens = 0;
        let somaSubtotal = 0;

        carrinho.forEach((item) => {
            const subtotal = item.preco * item.quantidade;
            somaItens += item.quantidade;
            somaSubtotal += subtotal;

            const linha = document.createElement('div');
            linha.className = 'carrinho-item';

            linha.innerHTML = `
                <div class="carrinho-item-info">
                    <strong>${item.produto}</strong>
                    <span>${formatarMoeda(item.preco)} un. • Subtotal: ${formatarMoeda(subtotal)}</span>
                </div>
                <div class="carrinho-item-controles">
                    <button type="button" class="btn-qtd btn-menos" aria-label="Diminuir quantidade">-</button>
                    <span class="qtd-valor">${item.quantidade}</span>
                    <button type="button" class="btn-qtd btn-mais" aria-label="Aumentar quantidade">+</button>
                    <button type="button" class="btn-remover" aria-label="Remover item">✕</button>
                </div>
            `;

            linha.querySelector('.btn-menos').addEventListener('click', () => alterarQuantidade(item.id_produto, -1));
            linha.querySelector('.btn-mais').addEventListener('click', () => alterarQuantidade(item.id_produto, 1));
            linha.querySelector('.btn-remover').addEventListener('click', () => removerDoCarrinho(item.id_produto));

            itensCarrinhoEl.appendChild(linha);
        });

        const totais = calcularTotais(somaSubtotal);

        if (totalItensEl) totalItensEl.textContent = String(somaItens);
        if (subtotalValorEl) subtotalValorEl.textContent = formatarMoeda(totais.subtotal);

        if (linhaDescontoCupom && codigoCupomAplicadoEl && valorDescontoCupomEl) {
            if (cupomAtivo && totais.descontoCupom > 0) {
                linhaDescontoCupom.classList.remove('oculto');
                codigoCupomAplicadoEl.textContent = cupomAtivo.codigo;
                valorDescontoCupomEl.textContent = `- ${formatarMoeda(totais.descontoCupom)}`;
            } else {
                linhaDescontoCupom.classList.add('oculto');
            }
        }

        if (linhaDescontoPix && valorDescontoPixEl) {
            if (totais.formaPagamento === 'pix' && totais.descontoPix > 0) {
                linhaDescontoPix.classList.remove('oculto');
                valorDescontoPixEl.textContent = `- ${formatarMoeda(totais.descontoPix)}`;
            } else {
                linhaDescontoPix.classList.add('oculto');
            }
        }

        if (totalValorEl) totalValorEl.textContent = formatarMoeda(totais.valorFinal);
        if (btnFinalizar) btnFinalizar.disabled = false;
    }

    function atualizarContador(totalExibido, termoBusca) {
        if (!contadorResultados) return;
        const sufixoBusca = termoBusca ? ` para "${termoBusca}"` : '';
        contadorResultados.textContent = `${totalExibido} produto(s)${sufixoBusca}`;
    }

    function renderizarCatalogo(termoBusca = '') {
        if (!gridCompras) return;

        // Garante que produtos inativos (status === false) nunca apareçam para venda
        const ativosCatalogo = produtosCatalogo.filter((item) => produtoEstaAtivo(item));

        const listaFiltrada = apenasEmEstoque
            ? ativosCatalogo.filter((item) => Number(item.quantidade ?? 0) > 0)
            : ativosCatalogo;

        atualizarContador(listaFiltrada.length, termoBusca);
        gridCompras.innerHTML = '';

        if (!listaFiltrada || listaFiltrada.length === 0) {
            const aviso = termoBusca
                ? `Nenhum produto disponível encontrado com "${termoBusca}".`
                : 'Nenhum produto ativo disponível no momento.';
            gridCompras.innerHTML = `<p class="vitrine-vazio">${aviso}</p>`;
            return;
        }

        listaFiltrada.forEach((item) => {
            const card = document.createElement('article');
            card.className = 'card-produto card-compra';

            const img = document.createElement('img');
            img.className = 'card-produto-img';
            img.src = item.imagem && String(item.imagem).trim() !== '' ? item.imagem.trim() : IMAGEM_PADRAO;
            img.alt = item.produto || 'Produto';
            img.loading = 'lazy';
            img.addEventListener('error', () => {
                if (img.src !== IMAGEM_PADRAO) {
                    img.src = IMAGEM_PADRAO;
                }
            });

            const corpo = document.createElement('div');
            corpo.className = 'card-produto-corpo';

            const titulo = document.createElement('h3');
            titulo.className = 'card-produto-titulo';
            titulo.textContent = item.produto || 'Produto sem nome';

            const preco = document.createElement('p');
            preco.className = 'card-produto-preco';
            preco.textContent = formatarMoeda(item.preco);

            const estoque = document.createElement('span');
            estoque.className = 'card-produto-estoque';
            const qtdEstoque = Number(item.quantidade ?? 0);
            estoque.textContent = qtdEstoque > 0 ? `Disponível: ${qtdEstoque}` : 'Esgotado';

            const btnAdd = document.createElement('button');
            btnAdd.type = 'button';
            btnAdd.className = 'btn-primary btn-add-carrinho';
            btnAdd.textContent = qtdEstoque > 0 ? 'Adicionar ao Carrinho' : 'Sem Estoque';
            btnAdd.disabled = qtdEstoque <= 0;
            btnAdd.addEventListener('click', () => adicionarAoCarrinho(item));

            corpo.appendChild(titulo);
            corpo.appendChild(preco);
            corpo.appendChild(estoque);
            corpo.appendChild(btnAdd);

            card.appendChild(img);
            card.appendChild(corpo);
            gridCompras.appendChild(card);
        });
    }

    async function carregarProdutos(termoRaw = '') {
        const cliente = obterClienteSupabase();
        if (!cliente) {
            gridCompras.innerHTML = '<p class="vitrine-vazio">Conexão com o banco não inicializada.</p>';
            exibirMensagem('Verifique js/conectar.js e o SDK do Supabase.');
            return;
        }

        const termo = String(termoRaw || '').trim();

        try {
            let query = cliente
                .from('produtos')
                .select('id_produto, produto, quantidade, preco, imagem, status')
                .not('status', 'is', false);

            if (termo !== '') {
                query = query.ilike('produto', `%${termo}%`);
            }

            const { data, error } = await query.order('produto', { ascending: true });

            if (error) {
                console.error('Erro ao buscar produtos:', error);
                gridCompras.innerHTML = '<p class="vitrine-vazio">Erro ao carregar produtos.</p>';
                exibirMensagem('Erro ao carregar produtos: ' + error.message);
                return;
            }

            produtosCatalogo = (data || []).filter((item) => produtoEstaAtivo(item));
            renderizarCatalogo(termo);
        } catch (err) {
            console.error('Erro inesperado ao carregar produtos:', err);
            gridCompras.innerHTML = '<p class="vitrine-vazio">Erro inesperado ao carregar produtos.</p>';
        }
    }

    function criarCardVendaHistorico(venda) {
        const prodInfo = mapaProdutosHistorico.get(Number(venda.id_produto));
        const nomeProd = prodInfo?.produto || `Produto #${venda.id_produto}`;
        const imgSrc = prodInfo?.imagem && String(prodInfo.imagem).trim() !== ''
            ? prodInfo.imagem.trim()
            : IMAGEM_PADRAO;

        const qtdComprada = Number(venda.quantidade ?? 0);
        const valorUnitarioEpoca = Number(prodInfo?.preco ?? 0);
        const subtotalItem = qtdComprada * valorUnitarioEpoca;

        const cupomRegistrado = venda.cupom ? String(venda.cupom).trim().toUpperCase() : '';
        const percCupom = cupomRegistrado && CUPONS_VALIDOS[cupomRegistrado]
            ? CUPONS_VALIDOS[cupomRegistrado].percentual
            : 0;

        const aposCupom = Math.max(0, subtotalItem * (1 - percCupom / 100));

        const formaPagBruta = String(venda.forma_pagamento || '').trim().toLowerCase();
        const percPix = formaPagBruta === 'pix' ? DESCONTO_PIX_PERCENTUAL : 0;
        const valorTotalPago = Math.max(0, aposCupom * (1 - percPix / 100));
        const dataSomente = formatarSomenteData(venda.created_at);

        const cardVenda = document.createElement('div');
        cardVenda.className = 'historico-item';

        const img = document.createElement('img');
        img.className = 'historico-img';
        img.src = imgSrc;
        img.alt = nomeProd;

        img.style.width = '44px';
        img.style.height = '44px';
        img.style.objectFit = 'cover';
        img.style.borderRadius = '6px';
        img.style.transition = 'transform 0.2s ease, box-shadow 0.2s ease';
        img.style.transformOrigin = 'center center';
        img.style.cursor = 'zoom-in';
        img.style.position = 'relative';
        img.style.zIndex = '1';

        img.addEventListener('mouseenter', () => {
            img.style.transform = 'scale(2)';
            img.style.zIndex = '20';
            img.style.boxShadow = '0 8px 18px rgba(15, 23, 42, 0.28)';
        });

        img.addEventListener('mouseleave', () => {
            img.style.transform = 'scale(1)';
            img.style.zIndex = '1';
            img.style.boxShadow = 'none';
        });

        img.addEventListener('error', () => {
            if (img.src !== IMAGEM_PADRAO) img.src = IMAGEM_PADRAO;
        });

        const info = document.createElement('div');
        info.className = 'historico-info';
        const textoCupom = cupomRegistrado
            ? `<span><strong>Cupom:</strong> ${cupomRegistrado}</span>`
            : '';
        const textoPagamento = `<span><strong>Pagamento:</strong> ${formatarFormaPagamentoLabel(formaPagBruta)}</span>`;

        info.innerHTML = `
            <strong>${nomeProd}</strong>
            <div class="historico-detalhes">
                <span><strong>Qtd:</strong> ${qtdComprada}</span>
                <span><strong>Data:</strong> ${dataSomente}</span>
                <span><strong>Unitário:</strong> ${formatarMoeda(valorUnitarioEpoca)}</span>
                <span><strong>Total pago:</strong> ${formatarMoeda(valorTotalPago)}</span>
                ${textoPagamento}
                ${textoCupom}
            </div>
        `;

        cardVenda.appendChild(img);
        cardVenda.appendChild(info);
        return cardVenda;
    }

    function atualizarControlesPaginacaoHistorico() {
        if (!paginacaoHistorico) return;

        const total = historicoVendasCompleto.length;
        if (total === 0) {
            paginacaoHistorico.classList.add('oculto');
            return;
        }

        const totalPaginas = Math.max(1, Math.ceil(total / ITENS_POR_PAGINA_HISTORICO));
        if (paginaAtualHistorico > totalPaginas) paginaAtualHistorico = totalPaginas;
        if (paginaAtualHistorico < 1) paginaAtualHistorico = 1;

        const inicio = (paginaAtualHistorico - 1) * ITENS_POR_PAGINA_HISTORICO;
        const fim = Math.min(inicio + ITENS_POR_PAGINA_HISTORICO, total);

        paginacaoHistorico.classList.remove('oculto');

        if (contadorHistorico) {
            contadorHistorico.textContent = `Mostrando ${inicio + 1}–${fim} de ${total} item(ns)`;
        }

        if (indicadorPaginaHistorico) {
            indicadorPaginaHistorico.textContent = `${paginaAtualHistorico} / ${totalPaginas}`;
        }

        if (btnPaginaAnteriorCompras) {
            btnPaginaAnteriorCompras.disabled = paginaAtualHistorico <= 1;
        }

        if (btnProximaPaginaCompras) {
            btnProximaPaginaCompras.disabled = paginaAtualHistorico >= totalPaginas;
        }
    }

    function renderizarPaginaHistorico() {
        if (!listaMinhasCompras) return;

        listaMinhasCompras.innerHTML = '';

        if (!historicoVendasCompleto || historicoVendasCompleto.length === 0) {
            listaMinhasCompras.innerHTML = '<p class="carrinho-vazio">Você ainda não realizou nenhuma compra.</p>';
            atualizarControlesPaginacaoHistorico();
            return;
        }

        const totalPaginas = Math.max(1, Math.ceil(historicoVendasCompleto.length / ITENS_POR_PAGINA_HISTORICO));
        if (paginaAtualHistorico > totalPaginas) paginaAtualHistorico = totalPaginas;
        if (paginaAtualHistorico < 1) paginaAtualHistorico = 1;

        const inicio = (paginaAtualHistorico - 1) * ITENS_POR_PAGINA_HISTORICO;
        const fim = inicio + ITENS_POR_PAGINA_HISTORICO;
        const itensDaPagina = historicoVendasCompleto.slice(inicio, fim);

        itensDaPagina.forEach((venda) => {
            listaMinhasCompras.appendChild(criarCardVendaHistorico(venda));
        });

        atualizarControlesPaginacaoHistorico();
    }

    async function carregarMinhasCompras(resetarPaginacao = true) {
        if (!listaMinhasCompras) return;

        if (resetarPaginacao) {
            paginaAtualHistorico = 1;
        }

        const cliente = obterClienteSupabase();
        if (!cliente) {
            listaMinhasCompras.innerHTML = '<p class="carrinho-vazio">Conexão não inicializada.</p>';
            atualizarControlesPaginacaoHistorico();
            return;
        }

        try {
            const { data: vendasData, error: erroVendas } = await cliente
                .from('vendas')
                .select('id_vendas, created_at, id_produto, quantidade, cupom, forma_pagamento')
                .eq('id_usuario', Number(usuarioLogado.id))
                .order('created_at', { ascending: false });

            if (erroVendas) {
                console.error('Erro ao carregar histórico de vendas:', erroVendas);
                listaMinhasCompras.innerHTML = '<p class="carrinho-vazio">Não foi possível carregar o histórico.</p>';
                historicoVendasCompleto = [];
                atualizarControlesPaginacaoHistorico();
                return;
            }

            historicoVendasCompleto = Array.isArray(vendasData) ? vendasData : [];

            if (historicoVendasCompleto.length === 0) {
                mapaProdutosHistorico = new Map();
                renderizarPaginaHistorico();
                return;
            }

            const idsUnicos = [...new Set(historicoVendasCompleto.map((v) => Number(v.id_produto)).filter(Boolean))];
            mapaProdutosHistorico = new Map();

            if (idsUnicos.length > 0) {
                const { data: prods } = await cliente
                    .from('produtos')
                    .select('id_produto, produto, imagem, preco')
                    .in('id_produto', idsUnicos);

                (prods || []).forEach((p) => {
                    mapaProdutosHistorico.set(Number(p.id_produto), p);
                });
            }

            renderizarPaginaHistorico();
        } catch (err) {
            console.error('Erro inesperado ao carregar histórico:', err);
            listaMinhasCompras.innerHTML = '<p class="carrinho-vazio">Erro inesperado ao carregar histórico.</p>';
            historicoVendasCompleto = [];
            atualizarControlesPaginacaoHistorico();
        }
    }

    if (btnPaginaAnteriorCompras) {
        btnPaginaAnteriorCompras.addEventListener('click', () => {
            if (paginaAtualHistorico > 1) {
                paginaAtualHistorico -= 1;
                renderizarPaginaHistorico();
            }
        });
    }

    if (btnProximaPaginaCompras) {
        btnProximaPaginaCompras.addEventListener('click', () => {
            const totalPaginas = Math.ceil(historicoVendasCompleto.length / ITENS_POR_PAGINA_HISTORICO);
            if (paginaAtualHistorico < totalPaginas) {
                paginaAtualHistorico += 1;
                renderizarPaginaHistorico();
            }
        });
    }

    if (inputPesquisa) {
        inputPesquisa.addEventListener('input', (event) => {
            carregarProdutos(event.target.value);
        });
    }

    if (btnLimparPesquisa) {
        btnLimparPesquisa.addEventListener('click', () => {
            if (inputPesquisa) {
                inputPesquisa.value = '';
                inputPesquisa.focus();
            }
            carregarProdutos('');
        });
    }

    if (btnFiltroTodos && btnFiltroEstoque) {
        btnFiltroTodos.addEventListener('click', () => {
            apenasEmEstoque = false;
            btnFiltroTodos.classList.add('ativo');
            btnFiltroEstoque.classList.remove('ativo');
            renderizarCatalogo(inputPesquisa ? inputPesquisa.value.trim() : '');
        });

        btnFiltroEstoque.addEventListener('click', () => {
            apenasEmEstoque = true;
            btnFiltroEstoque.classList.add('ativo');
            btnFiltroTodos.classList.remove('ativo');
            renderizarCatalogo(inputPesquisa ? inputPesquisa.value.trim() : '');
        });
    }

    if (btnAtualizarHistorico) {
        btnAtualizarHistorico.addEventListener('click', () => {
            carregarMinhasCompras(true);
        });
    }

    async function executarFinalizacaoCompra() {
        if (finalizandoCompra) return;

        if (carrinho.length === 0) {
            exibirMensagem('Adicione pelo menos um produto ao carrinho antes de finalizar.');
            return;
        }

        if (checkPossuiCupom && checkPossuiCupom.checked && inputCupom && inputCupom.value.trim() !== '' && !cupomAtivo) {
            exibirMensagem('Clique em "Aplicar" para validar o cupom antes de finalizar a compra.');
            return;
        }

        const cliente = obterClienteSupabase();
        if (!cliente) {
            exibirMensagem('Conexão com o banco não inicializada.');
            return;
        }

        finalizandoCompra = true;
        if (btnFinalizar) {
            btnFinalizar.disabled = true;
            btnFinalizar.textContent = 'Finalizando...';
        }
        exibirMensagem('');

        try {
            const idsProdutos = carrinho.map((item) => Number(item.id_produto));
            const { data: produtosAtuais, error: erroConsulta } = await cliente
                .from('produtos')
                .select('id_produto, produto, quantidade, status')
                .in('id_produto', idsProdutos);

            if (erroConsulta) {
                console.error('Erro ao conferir estoque:', erroConsulta);
                exibirMensagem('Erro ao conferir estoque: ' + erroConsulta.message);
                return;
            }

            const mapaProdutosAtual = new Map();
            (produtosAtuais || []).forEach((p) => {
                mapaProdutosAtual.set(Number(p.id_produto), p);
            });

            for (const item of carrinho) {
                const prodBanco = mapaProdutosAtual.get(Number(item.id_produto));
                if (!prodBanco || !produtoEstaAtivo(prodBanco)) {
                    exibirMensagem(
                        `O produto "${item.produto}" foi inativado e não está mais disponível para venda.`
                    );
                    await carregarProdutos(inputPesquisa ? inputPesquisa.value : '');
                    return;
                }

                const saldoBanco = Number(prodBanco.quantidade ?? 0);
                if (saldoBanco < Number(item.quantidade)) {
                    exibirMensagem(
                        `Estoque insuficiente para "${item.produto}". Disponível no momento: ${saldoBanco}.`
                    );
                    await carregarProdutos(inputPesquisa ? inputPesquisa.value : '');
                    return;
                }
            }

            const codigoCupomParaSalvar = cupomAtivo ? cupomAtivo.codigo : null;
            const formaPagamentoParaSalvar = obterFormaPagamentoSelecionada();

            const registrosVenda = carrinho.map((item) => ({
                id_usuario: Number(usuarioLogado.id),
                id_produto: Number(item.id_produto),
                quantidade: Number(item.quantidade),
                cupom: codigoCupomParaSalvar,
                forma_pagamento: formaPagamentoParaSalvar
            }));

            const { error: erroVenda } = await cliente
                .from('vendas')
                .insert(registrosVenda)
                .select();

            if (erroVenda) {
                console.error('Erro ao inserir venda:', erroVenda);
                exibirMensagem('Erro ao finalizar compra: ' + erroVenda.message);
                return;
            }

            for (const item of carrinho) {
                const prodBanco = mapaProdutosAtual.get(Number(item.id_produto));
                const saldoAnterior = Number(prodBanco?.quantidade ?? 0);
                const novaQuantidade = Math.max(0, saldoAnterior - Number(item.quantidade));

                const { error: erroEstoque } = await cliente
                    .from('produtos')
                    .update({ quantidade: novaQuantidade })
                    .eq('id_produto', Number(item.id_produto));

                if (erroEstoque) {
                    console.error(`Erro ao atualizar estoque do produto ${item.id_produto}:`, erroEstoque);
                    exibirMensagem(
                        `Venda registrada, mas houve erro ao atualizar o estoque de "${item.produto}".`
                    );
                    return;
                }
            }

            resetarEstadoPosVenda();
            exibirMensagem('Compra finalizada com sucesso!', '#15803d');
            await carregarProdutos(inputPesquisa ? inputPesquisa.value : '');
            await carregarMinhasCompras(true);
        } catch (err) {
            console.error('Erro inesperado ao finalizar compra:', err);
            exibirMensagem('Erro inesperado ao finalizar a compra.');
        } finally {
            finalizandoCompra = false;
            if (btnFinalizar) {
                btnFinalizar.textContent = 'Finalizar Compra';
                btnFinalizar.disabled = carrinho.length === 0;
            }
        }
    }

    if (btnFinalizar) {
        btnFinalizar.addEventListener('click', executarFinalizacaoCompra);
    }

    renderizarCarrinho();
    carregarProdutos('');
    carregarMinhasCompras(true);
});