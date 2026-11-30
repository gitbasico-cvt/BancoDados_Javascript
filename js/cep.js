// js/cep.js
// Serviço reutilizável de consulta de CEP via API pública ViaCEP

/**
 * Consulta um CEP na API ViaCEP e retorna os dados normalizados.
 * @param {string} cepDigitado - CEP com ou sem máscara (ex.: "49000-000" ou "49000000")
 * @returns {Promise<{ok: boolean, dados?: object, erro?: string}>}
 */
async function buscarCepViaCep(cepDigitado) {
    // Remove tudo que não for dígito
    const cepLimpo = String(cepDigitado || '').replace(/\D/g, '');

    if (cepLimpo.length !== 8) {
        return {
            ok: false,
            erro: 'Digite um CEP válido com 8 números.'
        };
    }

    try {
        const resposta = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);

        if (!resposta.ok) {
            return {
                ok: false,
                erro: 'Não foi possível consultar o serviço de CEP no momento.'
            };
        }

        const dados = await resposta.json();

        if (dados.erro) {
            return {
                ok: false,
                erro: 'CEP não encontrado.'
            };
        }

        return {
            ok: true,
            dados: {
                cep: dados.cep || cepLimpo,
                logradouro: dados.logradouro || '',
                bairro: dados.bairro || '',
                localidade: dados.localidade || '',
                uf: dados.uf || ''
            }
        };
    } catch (err) {
        console.error('Erro ao consultar ViaCEP:', err);
        return {
            ok: false,
            erro: 'Erro de rede ao buscar o CEP.'
        };
    }
}

/**
 * Vincula consulta automática a um input de CEP e preenche os campos informados.
 * Dispara ao sair do campo (blur) ou ao digitar os 8 números.
 *
 * @param {object} config
 * @param {string} config.cepId - ID do input de CEP
 * @param {string} [config.enderecoId] - ID do input de endereço/logradouro
 * @param {string} [config.bairroId] - ID do input de bairro
 * @param {string} [config.numeroId] - ID do input de número (recebe foco após preencher)
 * @param {string} [config.mensagemId] - ID de um elemento de feedback (opcional)
 */
function configurarBuscaCep(config = {}) {
    const inputCep = document.getElementById(config.cepId);
    if (!inputCep) return;

    const inputEndereco = config.enderecoId ? document.getElementById(config.enderecoId) : null;
    const inputBairro = config.bairroId ? document.getElementById(config.bairroId) : null;
    const inputNumero = config.numeroId ? document.getElementById(config.numeroId) : null;
    const elMensagem = config.mensagemId ? document.getElementById(config.mensagemId) : null;

    let ultimoCepConsultado = '';

    function mostrarAviso(texto, sucesso = false) {
        if (!elMensagem) return;
        elMensagem.textContent = texto;
        elMensagem.style.color = sucesso ? '#15803d' : '#b91c1c';
    }

    async function executarBusca(forcar = false) {
        const cepLimpo = inputCep.value.replace(/\D/g, '');

        if (cepLimpo.length < 8) {
            if (forcar && cepLimpo.length > 0) {
                mostrarAviso('Informe um CEP com 8 dígitos.');
            }
            return;
        }

        if (!forcar && cepLimpo === ultimoCepConsultado) {
            return;
        }

        ultimoCepConsultado = cepLimpo;
        mostrarAviso('Buscando CEP...', true);

        const resultado = await buscarCepViaCep(cepLimpo);

        if (!resultado.ok) {
            mostrarAviso(resultado.erro, false);
            return;
        }

        if (inputEndereco && resultado.dados.logradouro) {
            inputEndereco.value = resultado.dados.logradouro;
        }

        if (inputBairro && resultado.dados.bairro) {
            inputBairro.value = resultado.dados.bairro;
        }

        mostrarAviso('Endereço preenchido pelo CEP!', true);

        if (inputNumero) {
            inputNumero.focus();
        }
    }

    inputCep.addEventListener('blur', () => {
        executarBusca(false);
    });

    inputCep.addEventListener('input', () => {
        const cepLimpo = inputCep.value.replace(/\D/g, '');
        if (cepLimpo.length === 8) {
            executarBusca(false);
        }
    });
}