# Family & Friends

Projeto React + Vite com servidor Node. O pacote inclui a versão compilada e o código-fonte.

## Para testar em casa

1. Instale o Node.js 22.12 ou mais recente. Extraia a pasta e abra um terminal nela.
2. Execute `npm start`. A versão compilada em dist funciona sem instalar dependências.
3. No computador ou no navegador da TV, abra o endereço da rede local mostrado no terminal, por exemplo http://192.168.1.15:3000. Escolha o endereço do Wi-Fi se aparecer mais de um. Mantenha o servidor ligado. Se necessário, permita acesso na rede privada pelo firewall.
4. No celular, abra o link do QR no mesmo Wi-Fi. O primeiro celular reserva o controle por dois minutos para preencher o nome. Depois, mantenha a aba aberta.
5. Cole um link do YouTube em Fila. Em Pedidos, abra os pedidos e compartilhe o link separado. Fechar os pedidos invalida o link. O proprietário aprova ou recusa cada envio. Para começar outra sala, use Encerrar sala.
6. O som sai na TV por padrão. Para ouvir sem vídeo, use Fila → Enviar áudio para a TV no celular do proprietário. O YouTube exibe o vídeo no aparelho escolhido. Se o navegador bloquear o áudio, use Ativar som na TV. O botão Tela cheia desaparece ao entrar. Use Esc ou o controle da TV para sair.

## Fila e efeitos

Um link com list= entra como uma playlist inteira. Remova esse parâmetro para enviar só o vídeo. As setas percorrem os vídeos dentro da playlist. Pular playlist vai para o item seguinte da fila. A ordem e aprovação são por item. O botão de repetição alterna entre fila, item e desligado. A pulsação é visual, ajustável em BPM. Buzina, boing, trombone e rufar são sintetizados no aparelho escolhido. As capas e o conteúdo do player conservam suas cores originais.

## Desenvolvimento e hospedagem

Use `npm ci` e `npm run dev` para editar, depois `npm run build` e `npm start` para produção. A porta padrão é 3000, configurável por PORT. LAN_IP define o endereço usado em QR gerado via localhost. Em hospedagem use uma única instância Node com HTTPS e endereço público. A hospedagem estática isolada não sincroniza aparelhos. A fila fica na memória e é perdida ao reiniciar o processo ou após uma hora sem comunicação da TV. Projeto voltado a uso doméstico em rede de confiança. Compartilhe apenas o link de pedidos.

## Leilão e pedidos na TV

Em Pedidos, abra os pedidos e toque em Mostrar QR na TV. O QR aparece no canto inferior esquerdo, sem interromper o disco. O código é exclusivo para sugestões. É possível ocultá-lo e manter os pedidos abertos. A entrada em Jogos também oculta esse QR.

Em Jogos, selecione Iniciar jogos na TV e depois Leilão. O proprietário entra automaticamente com o nome do controle. Pode tocar em Começar mesmo sozinho e dar lances pelo painel Jogos. Cada convidado abre o QR da partida em seu próprio celular e escolhe o nome. Use o X para retirar participantes. A entrada fecha ao iniciar. O anfitrião controla a partida.

Marque um ou mais temas no Leilão. A opção Todos os temas inclui 200 itens, com 40 de Mercado e 20 em cada outro tema. Desmarcar a última opção restaura o catálogo completo. O máximo de rodadas acompanha a seleção, sem repetição. Cada pessoa dá um lance por rodada. Digite 1250,50 para R$ 1.250,50. A rodada encerra com todos os lances, pelo cronômetro ou pelo botão do anfitrião. A menor diferença absoluta vence, inclusive quando o lance ultrapassa o valor. Empatados recebem um ponto cada. Sem ranking há apenas o resultado de cada rodada. Até 40 jogadores por sala, incluindo o proprietário.

Os valores são referências fictícias em reais para diversão. Para obras de arte, o desafio usa uma avaliação fictícia do original. Não são cotações, laudos ou despesas históricas. Os lances não envolvem dinheiro real.

## Etarismo

Abra Jogos → Iniciar jogos na TV → Etarismo. Os convidados entram pelo novo QR e o proprietário já participa. Escolha Brasil, Internacional ou Misturado. São 30 artistas de cada grupo. A TV mostra o rosto e o nome. Digite a idade atual em anos inteiros de 1 a 120. O desafio usa o dia da abertura da rodada em Brasília, mesmo que a fotografia seja antiga.

Até a revelação, a TV mostra apenas quem respondeu. A menor diferença absoluta vence e o empate vale um ponto para cada vencedor. As opções de tempo, classificação e encerramento manual funcionam como no Leilão.

O arquivo etarismo.json contém os nomes, os grupos, as datas de nascimento no formato AAAA-MM-DD e os nomes das fotos. O campo zoom ajusta o enquadramento. Edite as datas com cuidado e salve antes de começar outra partida. O cálculo é automático e não considera a idade no momento da foto.

## Como colocar suas próprias imagens

1. Coloque a imagem na pasta imagens, ao lado de server.js. Use um nome simples, por exemplo minha-monalisa.jpg.
2. Abra leilao.json, localize Mona Lisa e altere o campo "imagem": "lote-01.jpg" para "imagem": "minha-monalisa.jpg". Não coloque o caminho inteiro. Formatos aceitos: jpg, jpeg, png, webp e avif.
3. Salve e inicie uma partida nova. Sem recompilar. Em servidor remoto, envie também a pasta imagens e o JSON atualizado. Se o arquivo falhar ou o campo estiver vazio, aparece o nome do item.
4. Também é possível editar nome, descricao e valor. Use ponto decimal no JSON e preserve id e tema para manter as associações. O servidor lê a lista ao iniciar a partida. As respostas não são enviadas ao jogador.

Para produção, mantenha auction.js, leilao.json, etarismo.json, cinefilo.json, recordes.json, quilomania.json, fortuna.json, clt.json e imagens junto de server.js e dist. Use npm start. O modo de desenvolvimento é para edição local.

As imagens dos sete catálogos estão em imagens. Veja CREDITOS.md para fontes e licenças. Os valores em leilao.json são gabaritos editáveis. Para testar a lógica do jogo, rode node --test auction.test.js.

## Cinéfilo

Em Jogos, escolha Cinéfilo. São 20 filmes brasileiros e 20 internacionais. Selecione um grupo ou Misturado. A TV mostra título, cartaz e pista. Para Shrek, A Era do Gelo, Ratatouille, Harry Potter e a Pedra Filosofal e Viva, a arte de título substitui o cartaz. Para usar suas versões, troque o campo imagem em cinefilo.json. Cada participante digita o ano de estreia do longa original com quatro algarismos. Para O Auto da Compadecida vale o lançamento no cinema. A menor distância em anos recebe um ponto, inclusive em caso de empate. Os palpites ficam ocultos até a revelação.

## Recordes

As 60 perguntas seguem o gabarito fornecido, incluindo as marcas arredondadas e os recortes históricos. Cada rodada é independente e mostra a unidade de medida. Aceita números negativos e até duas casas decimais. Digite 41419 para quarenta e um mil quatrocentos e dezenove, 9,58 para nove segundos e cinquenta e oito centésimos e use ± para alternar o sinal nas perguntas de temperatura.

A menor diferença vence. Ative Modo estouro para eliminar os palpites acima da resposta. Para -89,2 °C, por exemplo, -90 vale e -89 não vale. Se todos ultrapassarem a marca, ninguém pontua.

Os novos catálogos cinefilo.json e recordes.json ficam ao lado de server.js. Mantenha os dois na hospedagem junto com a pasta imagens. As fotografias ilustram as perguntas, inclusive por associação com lugares, objetos ou modalidades. Veja CREDITOS.md para as fontes.

A moldura dos jogos acompanha o BPM selecionado em Efeitos. Se a pulsação musical estiver parada, os jogos usam 110 BPM. A preferência por movimento reduzido suaviza o efeito. A animação não analisa o áudio.

## Histórico da TV

A TV guarda os identificadores das rodadas abertas em localStorage, na chave family-friends:seen:v1. Cada jogo tem uma lista própria. Uma nova sala no mesmo endereço e navegador reaproveita o histórico. Use uma aba de TV por vez. Uma TV diferente, outro domínio, dados apagados ou uma janela privada nova começam do zero. O servidor mantém a cópia da sala em memória. Se faltar acesso ao armazenamento, o histórico fica limitado à sala atual.

Em Jogos, abra o jogo e toque em Limpar histórico para liberar novamente todos os temas dele. A ação pede confirmação. Se houver poucos itens novos, o limite de rodadas diminui. Sem itens disponíveis, a partida fica bloqueada até mudar a seleção ou limpar o histórico.

## Quilomania

60 desafios com fotos reaproveitadas do Leilão. O peso é uma referência aproximada do jogo e varia conforme a versão, o porte e os acessórios. Use a unidade indicada na TV e no celular. São aceitas duas casas decimais. Vence a menor distância. O gabarito está em quilomania.json.

## Fortuna

30 pessoas formam 409 duplas. Escolha A ou B. Cada acerto vale um ponto. Os valores de fortuna.json estão em milhões de reais com câmbio fixo de jogo de R$ 5 por dólar. São estimativas publicadas em anos diferentes, sem atualização monetária, e podem divergir entre fontes. A comparação usa o patrimônio estimado ou espólio, e não a renda anual. Fontes e anos aparecem na revelação. As referências estão em CREDITOS.md. Uma mesma pessoa pode enfrentar adversários diferentes.

## Render

Web Service com uma instância. Execute npm ci && npm run build na compilação e npm start na inicialização. Os arquivos JSON e a pasta imagens devem estar no repositório.

Os cartões trazem nome e contexto da carreira. Lula e Flávio Bolsonaro usam bens declarados ao TSE em 2026, sem descontar dívidas. Para Danilo Gentili vale o intervalo publicado de R$ 50 a 100 milhões. Para Pedro Cardoso, a fonte diz apenas “alguns milhões”. O jogo usa R$ 10 milhões como teto operacional para evitar comparações próximas, sem atribuir esse valor ao ator. Para Ratinho a referência é um piso. Pares com intervalos sobrepostos ou valores iguais ficam fora. Os valores de celebridades são referências de entretenimento, sem verificação contábil.

## CLT

Na biblioteca, abra CLT. Selecione uma área, Áreas diferentes ou Misturado. Cada rodada compara duas profissões. Quem escolher o maior piso de referência ganha um ponto. O resultado exibe os valores em reais e os códigos da Classificação Brasileira de Ocupações (CBO). O histórico da TV identifica cada dupla, independentemente da ordem.

O arquivo clt.json traz 60 profissões e os links das tabelas do Portal Salário de 03/12/2026. O jogo usa a coluna Piso em reais mensais, arredondados como na tabela. Há 1.766 duplas com valores diferentes. As cifras servem como referência de jogo. Jornada, local e convenção coletiva podem mudar o piso aplicável a um contrato.

O campo pais de clt.json guarda a área da profissão para compartilhar a lógica do Fortuna. Preserve os identificadores para manter o histórico.

## Áudio na TV sem vídeo

Em Fila, selecione um ou mais arquivos de áudio que você pode compartilhar. Os arquivos passam pelo servidor da sala e ficam temporariamente em memória. Use HTTPS fora da rede doméstica. O envio é exclusivo do proprietário. Apenas a TV da sala pode baixar os arquivos. Cada faixa aceita até 25 MB, a sala aceita até 100 MB e o servidor limita o total a 180 MB. Remover a faixa, encerrar a sala, expirar a sessão ou reiniciar o servidor descarta esses dados.

MP3, M4A, OGG, WAV e FLAC dependem do suporte do navegador da TV. O nome do arquivo aparece como título. Para ouvir uma faixa adicionada a uma fila em andamento, selecione-a na lista. Os controles de pausa, avanço, volume e repetição continuam disponíveis no celular. As faixas de áudio sempre tocam na TV. A opção de trocar de aparelho se aplica aos links do YouTube e reinicia o vídeo atual.
