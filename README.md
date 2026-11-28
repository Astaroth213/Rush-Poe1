# Rush PoE 1

Assistente de leveling para a campanha do **Path of Exile 1** (Atos 1 a 10).

- Rota numerada no mapa-múndi de cada ato, com passo a passo por área no overlay
- Leitura do log do jogo (Client.txt, somente leitura) para avançar a rota sozinha
- Build do Path of Building, gema principal, onde pegar cada gema
- Análise de itens, comparador de upgrade, regex para vendedor e planejador de craft
- Cronômetro por ato, resistências, perfis por personagem

## Como instalar

1. Instale o [Node.js](https://nodejs.org) (versão LTS).
2. Baixe este repositório (botão verde **Code → Download ZIP**) e extraia **fora do OneDrive**.
3. Abra a pasta `projeto` e dê dois cliques em `GERAR_EXE.bat`.
4. O programa fica em `projeto/dist/Rush PoE 1-win32-x64/Rush PoE 1.exe`.

Depois disso, o programa se atualiza sozinho a partir deste repositório: ao abrir ele confere o arquivo `versao.json` e, se houver versão nova, baixa o `Rush_PoE1.html`.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `Rush_PoE1.html` | A página do programa (é o que a atualização automática baixa) |
| `versao.json` | Número da versão mais nova e o que mudou |
| `projeto/` | Arquivos para gerar o `.exe` (Electron) |
| `licencas/` | Licenças dos dados usados |

## Dados de terceiros

- Gemas, atributos, bases, essências e bancada: [Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding), licença MIT.
- Recompensas de missões, áreas e rota detalhada: [Exile Leveling](https://github.com/HeartofPhos/exile-leveling), licença MIT.
- Path of Exile é marca da Grinding Gear Games. Este projeto não é oficial.

O programa não envia teclas para o jogo, não lê a memória do jogo e não altera arquivos do jogo: só lê o `Client.txt` e a área de transferência (quando você aperta Ctrl+C sobre um item).
