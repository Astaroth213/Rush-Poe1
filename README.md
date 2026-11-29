# Rush PoE 1

Criado por **Caio (Astaroth213)**. Copyright (c) 2026. Uso pessoal gratuito; veja [LICENCA.txt](LICENCA.txt).

Assistente de leveling para a campanha do **Path of Exile 1** (Atos 1 a 10).

- Rota numerada no mapa-múndi de cada ato, com passo a passo por área no overlay
- Leitura do log do jogo (Client.txt, somente leitura) para avançar a rota sozinha
- Build do Path of Building, gema principal, onde pegar cada gema
- Análise de itens, comparador de upgrade, regex para vendedor e planejador de craft
- Aviso de troca de fase da build e ascendência por labirinto
- Overlay configurável (fonte, seções, transparência, clique atravessando)
- Filtro de itens da build (sobre o filtro do NeverSink, licença MIT)
- Aba Builds: busca em sites de builds e biblioteca de builds
- Aba Mercado com preços do poe.ninja e price check de itens (em inglês ou português)
- Cronômetro por ato, resistências, perfis por personagem

## Como instalar

1. Baixe o instalador em [Releases](https://github.com/Astaroth213/Rush-Poe1/releases/latest): `Rush-PoE-1-Instalador-x.y.z.exe`.
2. Dê dois cliques. Se o Windows mostrar "O Windows protegeu o computador", clique em **Mais informações → Executar assim mesmo** (o instalador não tem assinatura paga da Microsoft).
3. Escolha a pasta de instalação e responda se quer o atalho na Área de Trabalho.

Não precisa do Node.js. Para gerar o `.exe` à mão, use `projeto/GERAR_EXE.bat`.

Depois disso, o programa se atualiza sozinho a partir deste repositório: ao abrir ele confere o arquivo `versao.json` e, se houver versão nova, baixa o `Rush_PoE1.html`.

## Verificação automática

Cada envio para o ramo `main` passa pelo GitHub Actions (`.github/workflows/verificar.yml`), que roda `testes/verificar.js`:

- a página abre, tem o título certo e o script não tem erro de sintaxe;
- a versão do `versao.json` é a mesma da página;
- a rota tem os 10 atos, os mapas e as 12 provações;
- todos os nomes de área existem nos dados do Exile Leveling.

Só se tudo passar, o GitHub copia o `main` para o ramo `liberado`. O programa (a partir da versão 2.5) baixa as atualizações desse ramo, então um erro nunca chega até ele.

## Preços do mercado

O workflow `.github/workflows/precos.yml` roda a cada 3 horas, consulta o poe.ninja uma vez por categoria (com pausa, identificação e ETag, como pedem as regras em poe.ninja/docs/api) e grava `precos.json` no ramo `precos`. O programa baixa esse arquivo do GitHub; os computadores dos usuários não consultam o poe.ninja.

Este programa não é afiliado nem aprovado pela Grinding Gear Games.

## Atalhos

| Atalho | O que faz |
|---|---|
| Ctrl+Shift+O | Abre e fecha o overlay |
| Ctrl+Shift+→ / ← | Próximo / anterior passo |
| Ctrl+Shift+T | Liga e desliga o clique atravessando o overlay |

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `Rush_PoE1.html` | A página do programa (é o que a atualização automática baixa) |
| `versao.json` | Número da versão mais nova e o que mudou |
| `projeto/` | Arquivos para gerar o `.exe` (Electron) |
| `testes/` | Verificação automática usada pelo GitHub |
| `licencas/` | Licenças dos dados usados |

## Dados de terceiros

- Gemas, atributos, bases, essências e bancada: [Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding), licença MIT.
- Recompensas de missões, áreas e rota detalhada: [Exile Leveling](https://github.com/HeartofPhos/exile-leveling), licença MIT.
- Nomes em português de gemas, suportes e áreas: dados do jogo exportados pelo [RePoE](https://github.com/repoe-fork/repoe-fork.github.io).
- Path of Exile é marca da Grinding Gear Games. Este projeto não é oficial.

O programa não envia teclas para o jogo, não lê a memória do jogo e não altera arquivos do jogo: só lê o `Client.txt` e a área de transferência (quando você aperta Ctrl+C sobre um item).
