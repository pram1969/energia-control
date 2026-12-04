# Energia Control — Fase 2

## Instalar no telemóvel Android

Neste repositório, a aplicação compilada está na raiz e o código em `codigo/`. Uma PWA só se instala a partir de um endereço **HTTPS**.

1. Após alterações, execute `npm run build` em `codigo/` e copie o conteúdo de `codigo/dist/` para a raiz.
2. Abra o endereço no Chrome do telemóvel.
3. Menu ⋮ → **Instalar aplicação** (ou **Adicionar ao ecrã principal**).

O alojamento serve apenas o código. As faturas ficam no telemóvel (IndexedDB) e não são enviadas.
Mantenha sempre o mesmo endereço: os dados pertencem a esse endereço. Antes de mudar, exporte uma cópia.

## Desenvolvimento

    npm install
    npm test          # testes do motor de cálculo
    npm run preview   # compila e serve em http://localhost:8080 (usa python3)

## Arquitetura

    src/lib/calc.js     motor de cálculo (funções puras, testadas)
    src/lib/extrair.js  interpreta o texto de uma fatura (testado)
    src/lib/pdf.js      extrai o texto do PDF no dispositivo (pdf.js)
    src/lib/db.js       IndexedDB: faturas, contratos, documentos
    src/lib/backup.js   formato e validação das cópias de segurança
    src/lib/format.js   números e datas em formato português
    src/ui/             ecrãs React (Tailwind; ícones Lucide via react-icons/lu)
    public/             manifesto, service worker, ícones
    build.mjs           esbuild + Tailwind

Os preços e taxas de IVA não estão escritos no código: vêm das faturas que introduzir.

## Como são feitos os cálculos

- Linha = quantidade × preço, arredondada ao cêntimo.
- IVA = calculado sobre a soma das linhas de cada taxa.
- Preço médio do kWh = linhas "Energia" ÷ kWh, sem IVA e antes de descontos em linha própria.
  As linhas "Acesso às redes (à parte)" não entram neste preço.
- Consumo = soma dos kWh das linhas "Energia".
- Despesa por mês = cada fatura repartida igualmente pelos seus dias.
- Anual = últimos 365 dias até à fatura mais recente; com menos de 360 dias, projeção linear.
- Alertas: preço +1 %, consumo ±20 %, prazos a 60 dias, fatura mais recente com mais de 75 dias.

## Limitações

- Leitura automática: PDF com texto ou texto colado. Não há OCR de fotografias nem de PDF digitalizado.
- As regras de leitura ainda não foram testadas com faturas reais. Reveja sempre todos os campos.
- Só são lidas as primeiras 10 páginas. Sem comparação de ofertas e sem recomendação verde/amarelo/vermelho.
- Fatura conjunta (luz + gás): registar duas vezes, uma por energia, com o subtotal de cada uma.
  Encargos comuns devem entrar numa só delas.
- O que estiver a escrever num formulário perde-se se sair antes de guardar. Em alguns telemóveis, abrir a câmara
  pode recarregar a página: nesse caso fotografe primeiro e use "Galeria".
- Anexos até 10 MB. A cópia de segurança não é cifrada.
- Os alertas aparecem dentro da aplicação; não há notificações.
- Testado em Chromium com ecrã de Pixel 7 emulado, não num telemóvel real.

## Fases seguintes

2. Falta o OCR de fotografias no telemóvel (biblioteca tesseract.js) e afinar a leitura com faturas reais.
3. Importar os ficheiros oficiais de ofertas da ERSE, com data de atualização, e calcular o custo por oferta
   (inclui as regras de IVA, taxas e impostos, a validar).
4. Recomendação verde/amarelo/vermelho, ofertas duais e alertas de mercado.
