// js/index.js
// Carrega até 4 produtos ativos aleatoriamente e alterna automaticamente em carrossel

const LIMITE_CARROSSEL = 4;
const INTERVALO_AUTOMATICO_MS = 3200;

const trilhoProdutos = document.getElementById('grid-produtos');
const viewportEl = document.getElementById('carrossel-viewport');
const mensagemEl = document.getElementById('mensagem');

let produtosCarrossel = [];
let indiceAtual = 0;
let timerCarrossel = null;

function definirMensagem(texto, cor = '#b91c1c') {
    if (!mensagemEl) return;
    mensagemEl.textContent = texto;
    mensagemEl.style.color = cor;
}

function embaralharArray(lista) {
    const copia = [...lista];
    for (let i = copia.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
}

function formatarPreco(valor) {
    const numero = Number(valor);
    if (Number.isNaN(numero)) return '';
    return numero.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
}

function pararRotacaoAutomatica() {
    if (timerCarrossel !== null) {
        clearInterval(timerCarrossel);
        timerCarrossel = null;
    }
}

function iniciarRotacaoAutomatica() {
    pararRotacaoAutomatica();

    if (produtosCarrossel.length <= 1) return;

    timerCarrossel = setInterval(() => {
        indiceAtual = (indiceAtual + 1) % produtosCarrossel.length;
        if (trilhoProdutos) {
            trilhoProdutos.style.transform = `translateX(-${indiceAtual * 100}%)`;
        }
    }, INTERVALO_AUTOMATICO_MS);
}

function criarPlaceholderSvg() {
    const box = document.createElement('div');
    box.className = 'produto-card-sem-imagem';
    box.innerHTML = `
        <svg class="produto-svg-placeholder" viewBox="0 0 130 80" role="img" aria-label="Produto">
            <rect x="28" y="18" width="74" height="50" rx="8" fill="#2563eb" />
            <path d="M28 34 H102" stroke="#93c5fd" stroke-width="3" />
            <rect x="58" y="18" width="14" height="16" fill="#1e3a8a" opacity="0.4" />
        </svg>
    `;
    return box;
}

function criarSlideProduto(produto) {
    const slide = document.createElement('div');
    slide.className = 'carrossel-slide';

    const card = document.createElement('article');
    card.className = 'produto-card';

    card.addEventListener('click', () => {
        window.location.href = 'login.html';
    });

    const nomeProduto = produto.produto || produto.nome || 'Produto';

    if (produto.imagem && String(produto.imagem).trim() !== '') {
        const img = document.createElement('img');
        img.className = 'produto-card-imagem';
        img.src = String(produto.imagem).trim();
        img.alt = nomeProduto;
        img.loading = 'lazy';
        img.addEventListener('error', () => {
            img.replaceWith(criarPlaceholderSvg());
        });
        card.appendChild(img);
    } else {
        card.appendChild(criarPlaceholderSvg());
    }

    const titulo = document.createElement('h2');
    titulo.className = 'produto-card-titulo';
    titulo.textContent = nomeProduto;
    card.appendChild(titulo);

    const precoFormatado = formatarPreco(produto.preco);
    if (precoFormatado) {
        const preco = document.createElement('div');
        preco.className = 'produto-card-preco';
        preco.textContent = precoFormatado;
        card.appendChild(preco);
    }

    slide.appendChild(card);
    return slide;
}

function renderizarCarrossel(produtos) {
    pararRotacaoAutomatica();

    if (!trilhoProdutos) return;

    produtosCarrossel = embaralharArray(produtos).slice(0, LIMITE_CARROSSEL);
    indiceAtual = 0;
    trilhoProdutos.style.transform = 'translateX(0%)';
    trilhoProdutos.innerHTML = '';

    if (produtosCarrossel.length === 0) {
        trilhoProdutos.innerHTML = '<p class="vitrine-carregando">Nenhum produto disponível.</p>';
        return;
    }

    produtosCarrossel.forEach((produto) => {
        trilhoProdutos.appendChild(criarSlideProduto(produto));
    });

    iniciarRotacaoAutomatica();
}

async function carregarProdutosAleatorios() {
    if (typeof _supabase === 'undefined' || !_supabase) {
        definirMensagem('Conexão com o banco não inicializada.');
        renderizarCarrossel([]);
        return;
    }

    definirMensagem('');

    try {
        const { data, error } = await _supabase
            .from('produtos')
            .select('*')
            .eq('status', true);

        if (error) {
            console.error('Erro ao buscar produtos:', error.message);
            definirMensagem('Erro ao carregar os produtos.');
            renderizarCarrossel([]);
            return;
        }

        renderizarCarrossel(data || []);
    } catch (err) {
        console.error('Erro inesperado ao carregar produtos:', err);
        definirMensagem('Erro de rede ao consultar os produtos.');
        renderizarCarrossel([]);
    }
}

if (viewportEl) {
    viewportEl.addEventListener('mouseenter', pararRotacaoAutomatica);
    viewportEl.addEventListener('mouseleave', iniciarRotacaoAutomatica);
}

carregarProdutosAleatorios();