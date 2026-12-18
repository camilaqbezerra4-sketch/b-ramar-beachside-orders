// Modo turista: o app do cliente em português, espanhol ou inglês.
// As frases em português são a própria chave: t("Seu pedido") devolve a
// tradução no idioma escolhido, ou o português quando não houver.
import { createContext, useContext, useEffect, useSyncExternalStore } from "react";

export type Idioma = "pt" | "es" | "en";
export const IDIOMAS: Array<{ id: Idioma; nome: string; sigla: string }> = [
  { id: "pt", nome: "Português", sigla: "PT" },
  { id: "es", nome: "Español", sigla: "ES" },
  { id: "en", nome: "English", sigla: "EN" },
];

const CHAVE = "boramar:idioma";
let atual: Idioma = "pt";
let lido = false;
const ouvintes = new Set<() => void>();

function ler(): Idioma | null {
  try {
    const v = localStorage.getItem(CHAVE);
    return v === "pt" || v === "es" || v === "en" ? v : null;
  } catch {
    return null;
  }
}

export function definirIdioma(i: Idioma) {
  atual = i;
  try {
    localStorage.setItem(CHAVE, i);
  } catch {
    // sem armazenamento: vale só nesta visita
  }
  ouvintes.forEach((f) => f());
}

/** A pessoa já escolheu um idioma neste aparelho? */
export const idiomaEscolhido = () => ler() !== null;

/** Idioma do aparelho, quando não é português (para oferecer a troca). */
export function idiomaDoAparelho(): Idioma | null {
  if (typeof navigator === "undefined") return null;
  const l = (navigator.language || "").toLowerCase();
  return l.startsWith("es") ? "es" : l.startsWith("en") ? "en" : null;
}

const assinar = (f: () => void) => {
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
  };
};

export function useIdioma(): Idioma {
  const i = useSyncExternalStore(
    assinar,
    () => atual,
    () => "pt" as Idioma,
  );
  // a escolha guardada entra depois da primeira pintura (igual no servidor e no aparelho)
  useEffect(() => {
    if (lido) return;
    lido = true;
    const salvo = ler();
    if (salvo && salvo !== atual) {
      atual = salvo;
      ouvintes.forEach((f) => f());
    }
  }, []);
  return i;
}

export type Tradutor = (pt: string, vars?: Record<string, string | number>) => string;

export function traduzir(i: Idioma, pt: string, vars?: Record<string, string | number>) {
  let s = i === "pt" ? pt : (FRASES[pt]?.[i === "es" ? 0 : 1] ?? pt);
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/**
 * Idioma em uso nesta tela. Só a página do cliente liga o modo turista; o painel
 * e o garçom (que usam os mesmos componentes) ficam sempre em português.
 */
export const IdiomaDaTela = createContext<Idioma>("pt");

export function useT(): Tradutor {
  const i = useContext(IdiomaDaTela);
  return (pt, vars) => traduzir(i, pt, vars);
}

export const useIdiomaDaTela = () => useContext(IdiomaDaTela);

// [espanhol, inglês]
const FRASES: Record<string, [string, string]> = {
  // geral
  Carregando: ["Cargando", "Loading"],
  "Carregando o cardápio…": ["Cargando la carta…", "Loading the menu…"],
  "O cardápio não abriu. Confere a internet?": [
    "La carta no abrió. ¿Revisas tu internet?",
    "The menu didn't open. Can you check your connection?",
  ],
  "Tentar de novo": ["Intentar de nuevo", "Try again"],
  "Esta barraca não está recebendo pedidos agora.": [
    "Este lugar no está recibiendo pedidos ahora.",
    "This place isn't taking orders right now.",
  ],
  "Não achamos a mesa {n} aqui.": [
    "No encontramos la mesa {n} aquí.",
    "We couldn't find table {n} here.",
  ],
  "Chama o garçom que ele anota seu pedido.": [
    "Llama al mozo y él toma tu pedido.",
    "Call the waiter and they'll take your order.",
  ],
  "Mesa {n}": ["Mesa {n}", "Table {n}"],
  Idioma: ["Idioma", "Language"],
  Fechar: ["Cerrar", "Close"],
  Total: ["Total", "Total"],
  opcional: ["opcional", "optional"],
  acabou: ["se acabó", "sold out"],
  "Agora não": ["Ahora no", "Not now"],
  "Outro valor": ["Otro valor", "Other amount"],
  "Pronto, paguei": ["Listo, ya pagué", "Done, I've paid"],
  "Falar com o suporte no WhatsApp": [
    "Hablar con soporte por WhatsApp",
    "Chat with support on WhatsApp",
  ],

  // cardápio
  "O que vai ser hoje?": ["¿Qué vas a pedir hoy?", "What will it be today?"],
  Categorias: ["Categorías", "Categories"],
  "Buscar no cardápio": ["Buscar en la carta", "Search the menu"],
  "Limpar busca": ["Borrar búsqueda", "Clear search"],
  "{n} item encontrado": ["{n} ítem encontrado", "{n} item found"],
  "{n} itens encontrados": ["{n} ítems encontrados", "{n} items found"],
  "Nada com esse nome. Tenta outra palavra ou escolha uma categoria.": [
    "Nada con ese nombre. Prueba otra palabra o elige una categoría.",
    "Nothing with that name. Try another word or pick a category.",
  ],
  "Itens que a barraca marcou como vegetarianos ou veganos. Na dúvida, pergunte ao garçom.": [
    "Ítems que el lugar marcó como vegetarianos o veganos. Si tienes dudas, pregunta al mozo.",
    "Items the venue marked as vegetarian or vegan. If in doubt, ask the waiter.",
  ],
  "Vegetariano / Vegano": ["Vegetariano / Vegano", "Vegetarian / Vegan"],
  vegano: ["vegano", "vegan"],
  vegetariano: ["vegetariano", "vegetarian"],
  "a partir de ": ["desde ", "from "],
  "{n} no pedido": ["{n} en el pedido", "{n} in your order"],
  Escolher: ["Elegir", "Choose"],
  Adicionar: ["Agregar", "Add"],
  "Tirar um {nome}": ["Quitar un {nome}", "Remove one {nome}"],
  "Mais um {nome}": ["Uno más de {nome}", "One more {nome}"],
  "Ver meu pedido": ["Ver mi pedido", "View my order"],
  "Fechar a conta": ["Cerrar la cuenta", "Pay the bill"],
  "Deixar o serviço do garçom": ["Dejar la propina del mozo", "Leave the waiter's tip"],

  // escolhas
  "Pôr no pedido": ["Agregar al pedido", "Add to order"],
  "escolha uma": ["elige una", "choose one"],
  "até {n}": ["hasta {n}", "up to {n}"],
  " · misturar + {valor}": [" · mezclar + {valor}", " · mixing + {valor}"],
  " · misturar sai pelo mesmo preço": [" · mezclar cuesta lo mismo", " · mixing costs the same"],
  "Acabou hoje:": ["Se acabó hoy:", "Sold out today:"],
  Observação: ["Observación", "Note"],
  "Ex.: pouco açúcar": ["Ej.: poco azúcar", "E.g. less sugar"],
  "Ex.: pouco açúcar, sem gelo": ["Ej.: poco azúcar, sin hielo", "E.g. less sugar, no ice"],
  "Obs: {obs} · mudar": ["Obs.: {obs} · cambiar", "Note: {obs} · change"],
  "+ observação": ["+ observación", "+ note"],

  // pedido
  "Seu pedido": ["Tu pedido", "Your order"],
  "Enviando…": ["Enviando…", "Sending…"],
  "Bora pagar no Pix · {valor}": ["Pagar con Pix · {valor}", "Pay with Pix · {valor}"],
  "Pedir e chamar o garçom": ["Pedir y llamar al mozo", "Order and call the waiter"],
  "Pedir e pôr na conta": ["Pedir y anotar en la cuenta", "Order and add to the bill"],
  "Quer deixar uma caixinha?": ["¿Quieres dejar una propina?", "Would you like to leave a tip?"],
  "É opcional, e vai direto pro garçom.": [
    "Es opcional y va directo al mozo.",
    "It's optional and goes straight to the waiter.",
  ],
  "Outro valor de caixinha": ["Otro valor de propina", "Other tip amount"],
  "Sem taxa de aplicativo.": ["Sin cargo por la app.", "No app fee."],
  " O serviço do garçom fica pro final, sem pressa.": [
    " La propina del mozo queda para el final, sin apuro.",
    " The waiter's tip comes at the end, no rush.",
  ],
  "Como prefere pagar?": ["¿Cómo prefieres pagar?", "How would you like to pay?"],
  "Forma de pagamento": ["Forma de pago", "Payment method"],
  "Pix agora": ["Pix ahora", "Pix now"],
  "Vai direto pra barraca": ["Va directo al lugar", "Goes straight to the venue"],
  "Cartão com o garçom": ["Tarjeta con el mozo", "Card with the waiter"],
  "Ele leva a maquininha até você": [
    "Él lleva el posnet hasta ti",
    "They bring the card machine to you",
  ],
  "Pôr na conta": ["Anotar en la cuenta", "Add to the bill"],
  "Paga tudo no final": ["Pagas todo al final", "Pay everything at the end"],
  "Quem te atendeu?": ["¿Quién te atendió?", "Who served you?"],
  "Toca no nome de quem te atendeu, assim o valor vai certinho pra pessoa.": [
    "Toca el nombre de quien te atendió, así el valor llega a la persona correcta.",
    "Tap the name of who served you, so the amount goes to the right person.",
  ],

  // avisos do pedido
  "Não deu para registrar o pedido. Tenta de novo ou chama o garçom.": [
    "No se pudo registrar el pedido. Intenta de nuevo o llama al mozo.",
    "We couldn't place the order. Try again or call the waiter.",
  ],
  "Estes itens acabaram ou saíram do cardápio: {itens}.": [
    "Estos ítems se acabaron o salieron de la carta: {itens}.",
    "These items are sold out or off the menu: {itens}.",
  ],
  "Escolha quem atendeu para registrar a caixinha.": [
    "Elige quién te atendió para registrar la propina.",
    "Choose who served you to register the tip.",
  ],
  "Essa mesa não existe nesta barraca.": [
    "Esa mesa no existe en este lugar.",
    "This table doesn't exist here.",
  ],
  "Sua conta já está em {valor}. Que tal acertar antes do próximo pedido?": [
    "Tu cuenta ya está en {valor}. ¿Qué tal pagarla antes del próximo pedido?",
    "Your bill is already at {valor}. How about settling it before the next order?",
  ],
  "Aqui o pagamento é feito na hora. Escolha Pix ou cartão.": [
    "Aquí se paga en el momento. Elige Pix o tarjeta.",
    "Here you pay as you order. Choose Pix or card.",
  ],
  "Pedido inválido. Confira os itens e tente de novo.": [
    "Pedido inválido. Revisa los ítems e intenta de nuevo.",
    "Invalid order. Check the items and try again.",
  ],
  "Falta uma escolha em algum item. Confere e tenta de novo.": [
    "Falta una elección en algún ítem. Revisa e intenta de nuevo.",
    "A choice is missing on an item. Check and try again.",
  ],

  // Pix
  "Bora pagar no Pix": ["Pagar con Pix", "Pay with Pix"],
  "Voltar ao pedido": ["Volver al pedido", "Back to order"],
  "Esse pedido expirou. Sem problema, é só montar de novo.": [
    "Este pedido venció. No pasa nada, solo ármalo de nuevo.",
    "This order expired. No problem, just build it again.",
  ],
  "Pix para {nome}": ["Pix para {nome}", "Pix to {nome}"],
  "QR Code do Pix, {valor}": ["Código QR de Pix, {valor}", "Pix QR code, {valor}"],
  "Abre o app do banco e lê o QR, ou copia o código. O valor já vem certinho.": [
    "Abre la app de tu banco o billetera y escanea el QR, o copia el código. El valor ya viene cargado.",
    "Open your bank or wallet app and scan the QR, or copy the code. The amount is already filled in.",
  ],
  "Código copiado": ["Código copiado", "Code copied"],
  "Copiar código Pix": ["Copiar código Pix", "Copy Pix code"],
  "Vai rachar?": ["¿Van a dividir?", "Splitting the bill?"],
  "Dividir por quantos?": ["¿Dividir entre cuántos?", "Split between how many?"],
  "{valor} cada": ["{valor} cada uno", "{valor} each"],
  "É só uma conta de cabeça: o Pix continua um só, de {valor}.": [
    "Es solo una cuenta rápida: el Pix sigue siendo uno solo, de {valor}.",
    "Just quick math: it's still a single Pix payment of {valor}.",
  ],
  "Vem de fora do Brasil?": ["¿Vienes de fuera de Brasil?", "Visiting from abroad?"],
  "Algumas carteiras digitais de fora conseguem pagar o QR do Pix, como Mercado Pago, Belo, Lemon e Ualá (Argentina) e carteiras ligadas ao Alipay+. Abra a sua, escolha pagar com QR ou Pix e leia este código. O valor na sua moeda aparece na carteira antes de confirmar.":
    [
      "Algunas billeteras digitales de otros países pueden pagar el QR de Pix, como Mercado Pago, Belo, Lemon y Ualá (Argentina) y billeteras asociadas a Alipay+. Abre la tuya, elige pagar con QR o Pix y escanea este código. El valor en tu moneda aparece en la billetera antes de confirmar.",
      "Some foreign digital wallets can pay a Pix QR code, such as Mercado Pago, Belo, Lemon and Ualá (Argentina) and wallets linked to Alipay+. Open yours, choose to pay with QR or Pix and scan this code. The amount in your currency shows in the wallet before you confirm.",
    ],
  "Se a sua carteira não ler o código, chama o garçom: dá pra pagar no cartão ou em dinheiro.": [
    "Si tu billetera no lee el código, llama al mozo: puedes pagar con tarjeta o en efectivo.",
    "If your wallet can't read the code, call the waiter: you can pay by card or cash.",
  ],

  // conta
  "Sua conta": ["Tu cuenta", "Your bill"],
  "A barraca já está conferindo seu Pix.": [
    "El lugar ya está verificando tu Pix.",
    "The venue is already checking your Pix.",
  ],
  "Valeu, até a próxima!": ["¡Gracias, hasta la próxima!", "Thanks, see you next time!"],
  "A barraca vai conferir o Pix. Aproveita o resto do dia.": [
    "El lugar va a verificar el Pix. Disfruta el resto del día.",
    "The venue will check the Pix. Enjoy the rest of your day.",
  ],
  "Prefere cartão ou dinheiro? É só chamar o garçom.": [
    "¿Prefieres tarjeta o efectivo? Solo llama al mozo.",
    "Prefer card or cash? Just call the waiter.",
  ],
  "Nada em aberto por aqui. Tudo certo!": [
    "Nada pendiente por aquí. ¡Todo en orden!",
    "Nothing open here. All good!",
  ],
  "{nome} agradece!": ["¡{nome} te lo agradece!", "{nome} says thanks!"],
  "Valeu pela preferência. Aproveita o resto do dia.": [
    "Gracias por elegirnos. Disfruta el resto del día.",
    "Thanks for coming. Enjoy the rest of your day.",
  ],
  "Fechar recado": ["Cerrar aviso", "Close message"],

  // serviço do garçom
  "O garçom": ["El mozo", "The waiter"],
  "Serviço do garçom": ["Propina del mozo", "Waiter's tip"],
  "É opcional, e faz diferença pra quem te atendeu.": [
    "Es opcional y hace la diferencia para quien te atendió.",
    "It's optional, and it makes a difference to whoever served you.",
  ],
  "Um instante…": ["Un momento…", "One moment…"],
  "Deixar {valor} no Pix": ["Dejar {valor} con Pix", "Leave {valor} with Pix"],
  "Outro valor de serviço": ["Otro valor de propina", "Other tip amount"],
  "Esse garçom ainda não tem Pix por aqui. Pode deixar direto com ele, no dinheiro ou no cartão.": [
    "Este mozo todavía no tiene Pix aquí. Puedes dejarla directamente con él, en efectivo o con tarjeta.",
    "This waiter doesn't have Pix here yet. You can tip them directly, in cash or by card.",
  ],

  // acompanhamento
  "Não deu pra abrir a conta": ["No se pudo abrir la cuenta", "Couldn't open the bill"],
  "Chama o garçom que ele resolve rapidinho.": [
    "Llama al mozo y lo resuelve enseguida.",
    "Call the waiter and they'll sort it out quickly.",
  ],
  "Esse pedido expirou": ["Este pedido venció", "This order expired"],
  "O pagamento não chegou a tempo. É só montar de novo.": [
    "El pago no llegó a tiempo. Solo ármalo de nuevo.",
    "The payment didn't arrive in time. Just build it again.",
  ],
  "Pedido enviado!": ["¡Pedido enviado!", "Order sent!"],
  "Assim que a barraca vir o Pix, já começa o preparo.": [
    "Apenas el lugar vea el Pix, empieza la preparación.",
    "As soon as the venue sees the Pix, they start preparing it.",
  ],
  "Já já o garçom chega com a maquininha.": [
    "Enseguida llega el mozo con el posnet.",
    "The waiter is on the way with the card machine.",
  ],
  "Anotado!": ["¡Anotado!", "Got it!"],
  "A barraca confirma sua mesa e já manda pra cozinha.": [
    "El lugar confirma tu mesa y lo manda a la cocina.",
    "The venue confirms your table and sends it to the kitchen.",
  ],
  "Pedido na fila": ["Pedido en la fila", "Order in the queue"],
  "A cozinha já recebeu. Relaxa aí.": [
    "La cocina ya lo recibió. Relájate.",
    "The kitchen has it. Sit back and relax.",
  ],
  "Tá saindo!": ["¡Ya sale!", "Coming up!"],
  "A cozinha está preparando seu pedido.": [
    "La cocina está preparando tu pedido.",
    "The kitchen is preparing your order.",
  ],
  "Ficou pronto": ["Está listo", "It's ready"],
  "O garçom já leva até a sua mesa.": [
    "El mozo ya lo lleva a tu mesa.",
    "The waiter is bringing it to your table.",
  ],
  "Chegou!": ["¡Llegó!", "It's here!"],
  "Bom proveito. Se quiser mais alguma coisa, é só pedir.": [
    "Buen provecho. Si quieres algo más, solo pídelo.",
    "Enjoy. If you want anything else, just order.",
  ],
  "Fechar acompanhamento": ["Cerrar seguimiento", "Close tracking"],
  Enviado: ["Enviado", "Sent"],
  "Em preparo": ["En preparación", "Preparing"],
  "A caminho": ["En camino", "On the way"],
  "A internet deu uma oscilada, mas seu pedido está guardado e vai sozinho assim que o sinal voltar.":
    [
      "Internet falló un momento, pero tu pedido está guardado y se envía solo cuando vuelva la señal.",
      "The connection dropped for a moment, but your order is saved and will go through as soon as the signal is back.",
    ],

  // avaliação
  "Como foi pedir pelo celular?": [
    "¿Qué tal fue pedir por el celular?",
    "How was ordering on your phone?",
  ],
  "Quer contar algo? O que achou fácil ou difícil (opcional)": [
    "¿Quieres contarnos algo? Qué te pareció fácil o difícil (opcional)",
    "Anything to tell us? What was easy or hard (optional)",
  ],
  "Valeu pela resposta!": ["¡Gracias por responder!", "Thanks for your answer!"],
  "Isso ajuda a deixar tudo mais fácil.": [
    "Eso ayuda a hacerlo todo más fácil.",
    "It helps us make everything easier.",
  ],
  "Nota de 1 a 5": ["Nota de 1 a 5", "Rating from 1 to 5"],
  "Muito difícil": ["Muy difícil", "Very hard"],
  Difícil: ["Difícil", "Hard"],
  "Mais ou menos": ["Más o menos", "So-so"],
  Fácil: ["Fácil", "Easy"],
  "Muito fácil": ["Muy fácil", "Very easy"],
  "Comentário (opcional)": ["Comentario (opcional)", "Comment (optional)"],
  "Enviar comentário": ["Enviar comentario", "Send comment"],
  Pronto: ["Listo", "Done"],

  // preço combinado
  "Preço combinado": ["Precio acordado", "Clear prices"],
  "Vale o preço do cardápio. Nada entra na conta sem você pedir.": [
    "Vale el precio de la carta. Nada entra en la cuenta sin que lo pidas.",
    "Menu prices are what you pay. Nothing goes on the bill unless you order it.",
  ],
  "Sem consumo mínimo": ["Sin consumo mínimo", "No minimum spend"],
  "Consumo mínimo: {valor}": ["Consumo mínimo: {valor}", "Minimum spend: {valor}"],
  "Consumo mínimo por mesa: {valor}.": [
    "Consumo mínimo por mesa: {valor}.",
    "Minimum spend per table: {valor}.",
  ],
  "Aqui não tem consumo mínimo.": ["Aquí no hay consumo mínimo.", "There's no minimum spend here."],
  "Serviço {n}% opcional": ["Propina {n}% opcional", "{n}% tip, optional"],
  "Serviço do garçom: {n}% sugerido no final. É opcional.": [
    "Propina del mozo: {n}% sugerido al final. Es opcional.",
    "Waiter's tip: {n}% suggested at the end. It's optional.",
  ],
  "Sem taxa de serviço": ["Sin cargo por servicio", "No service charge"],
  "Sem taxa de serviço. Caixinha, só se você quiser.": [
    "Sin cargo por servicio. Propina, solo si quieres.",
    "No service charge. Tip only if you want to.",
  ],
  "Sem taxa de app": ["Sin cargo por la app", "No app fee"],
  "Pedir pelo celular não custa nada a mais.": [
    "Pedir por el celular no cuesta nada extra.",
    "Ordering on your phone costs nothing extra.",
  ],
  "{nome}: {valor}": ["{nome}: {valor}", "{nome}: {valor}"],
  "Cobrado só se você pedir:": ["Se cobra solo si lo pides:", "Charged only if you ask for it:"],
  "Sua conta fica aqui no celular o tempo todo, item por item.": [
    "Tu cuenta queda aquí en el celular todo el tiempo, ítem por ítem.",
    "Your bill stays here on your phone the whole time, item by item.",
  ],
  "Aviso da casa:": ["Aviso del lugar:", "Note from the venue:"],
  "Dúvida ou problema com a conta? Fale com a barraca. Se precisar, Procon: {contato}.": [
    "¿Dudas o problemas con la cuenta? Habla con el lugar. Si lo necesitas, Procon (defensa del consumidor): {contato}.",
    "Questions or a problem with the bill? Talk to the venue. If needed, Procon (consumer protection): {contato}.",
  ],
  "Ver as regras": ["Ver las reglas", "See the rules"],
  "Ver menos": ["Ver menos", "Show less"],
  "Consumo mínimo combinado: {valor} por mesa.": [
    "Consumo mínimo acordado: {valor} por mesa.",
    "Agreed minimum spend: {valor} per table.",
  ],
  "Valores em reais (R$).": [
    "Valores en reales brasileños (R$).",
    "Prices in Brazilian reais (R$).",
  ],
  "Tradução automática de apoio. Na dúvida, pergunte ao garçom.": [
    "Traducción de apoyo. Si tienes dudas, pregunta al mozo.",
    "Helper translation. If in doubt, ask the waiter.",
  ],
};

// ---------------------------------------------------------------------
// Dica de tradução dos itens do cardápio (glossário de praia do Nordeste).
// Não traduz o nome: só mostra, embaixo, uma pista do que é.
// ---------------------------------------------------------------------

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// nome inteiro (categorias e itens comuns) → [espanhol, inglês]
const NOMES: Record<string, [string, string]> = {
  "petiscos e porcoes": ["Picadas y porciones", "Snacks and sharing plates"],
  petiscos: ["Picadas", "Snacks"],
  porcoes: ["Porciones", "Sharing plates"],
  caldinhos: ["Caldos en vaso", "Small hot broths"],
  "pratos e frutos do mar": ["Platos y mariscos", "Mains and seafood"],
  pratos: ["Platos", "Mains"],
  "frutos do mar": ["Mariscos", "Seafood"],
  cervejas: ["Cervezas", "Beers"],
  "drinks e bebidas": ["Tragos y bebidas", "Cocktails and drinks"],
  bebidas: ["Bebidas", "Drinks"],
  drinks: ["Tragos", "Cocktails"],
  sobremesas: ["Postres", "Desserts"],
  "cadeira e guarda sol": ["Silla y sombrilla", "Chair and umbrella"],
  "batata frita": ["Papas fritas", "French fries"],
  "macaxeira frita": ["Mandioca frita", "Fried cassava"],
  "queijo coalho assado": ["Queso coalho a la parrilla", "Grilled coalho cheese"],
  "calabresa acebolada": ["Chorizo calabresa con cebolla", "Sliced sausage with onions"],
  "carne de sol com macaxeira": [
    "Carne salada y secada al sol con mandioca",
    "Sun-dried salted beef with cassava",
  ],
  "isca de peixe": ["Bastones de pescado frito", "Fried fish strips"],
  "peixe frito": ["Pescado frito", "Fried fish"],
  "camarao alho e oleo": ["Camarones al ajillo", "Garlic shrimp"],
  "camarao empanado": ["Camarones empanados", "Breaded shrimp"],
  "lula a dore": ["Rabas (calamar frito)", "Fried calamari"],
  "casquinho de caranguejo": ["Cangrejo gratinado en su caparazón", "Stuffed crab shell"],
  "pastel de camarao": ["Empanada frita de camarón", "Fried shrimp pastry"],
  "agulhinha frita": ["Pescaditos fritos (aguja)", "Fried needlefish"],
  arrumadinho: [
    "Porotos, carne seca, farofa y vinagreta",
    "Beans, dried beef, toasted cassava flour and salsa",
  ],
  "caldinho de feijao": ["Caldo de porotos", "Bean broth"],
  "caldinho de camarao": ["Caldo de camarón", "Shrimp broth"],
  "caldinho de peixe": ["Caldo de pescado", "Fish broth"],
  "caldinho de sururu": ["Caldo de sururu (mejillón pequeño)", "Sururu broth (small mussel)"],
  "caldinho de mocoto": ["Caldo de pata de res", "Cow's foot broth"],
  "peixe frito completo": ["Pescado frito con guarniciones", "Fried fish with sides"],
  "peixe na brasa": ["Pescado a la parrilla", "Grilled fish"],
  "peixada pernambucana": [
    "Guiso de pescado con verduras y leche de coco",
    "Fish stew with vegetables and coconut milk",
  ],
  "camarao na moranga": [
    "Camarones cremosos servidos en zapallo",
    "Creamy shrimp served in a pumpkin",
  ],
  "moqueca de peixe": ["Guiso de pescado con leche de coco", "Fish stew with coconut milk"],
  "arroz de camarao": ["Arroz con camarones", "Shrimp rice"],
  "agua mineral": ["Agua mineral", "Mineral water"],
  "agua de coco": ["Agua de coco", "Coconut water"],
  "refrigerante lata": ["Gaseosa en lata", "Canned soda"],
  "suco natural": ["Jugo natural", "Fresh juice"],
  caipirinha: ["Cachaça, lima y azúcar", "Cachaça, lime and sugar"],
  caipiroska: ["Vodka, lima y azúcar", "Vodka, lime and sugar"],
  caipifruta: ["Caipirinha con frutas", "Fruit caipirinha"],
  "gin tonica": ["Gin tonic", "Gin and tonic"],
  "batida de coco": ["Trago cremoso de coco", "Creamy coconut cocktail"],
  "drink de frutas": ["Trago de frutas", "Fruit cocktail"],
  "salada de frutas": ["Ensalada de frutas", "Fruit salad"],
  "cartola pernambucana": [
    "Banana frita con queso, azúcar y canela",
    "Fried banana with cheese, sugar and cinnamon",
  ],
  sorvete: ["Helado", "Ice cream"],
  picole: ["Paleta helada", "Ice pop"],
  "guarda sol": ["Sombrilla", "Beach umbrella"],
  cadeira: ["Silla", "Chair"],
  espreguicadeira: ["Reposera", "Sun lounger"],
  cooler: ["Conservadora", "Cooler"],
};

// palavras soltas, para quando o nome inteiro não está na lista
const TERMOS: Array<[string, string, string]> = [
  ["carne de sol", "carne secada al sol", "sun-dried beef"],
  ["queijo coalho", "queso coalho", "coalho cheese"],
  ["agua de coco", "agua de coco", "coconut water"],
  ["guarda sol", "sombrilla", "umbrella"],
  ["camarao", "camarón", "shrimp"],
  ["peixe", "pescado", "fish"],
  ["lula", "calamar", "squid"],
  ["polvo", "pulpo", "octopus"],
  ["caranguejo", "cangrejo", "crab"],
  ["siri", "cangrejo", "crab"],
  ["lagosta", "langosta", "lobster"],
  ["ostra", "ostra", "oyster"],
  ["sururu", "mejillón pequeño", "small mussel"],
  ["marisco", "marisco", "shellfish"],
  ["frango", "pollo", "chicken"],
  ["carne", "carne", "beef"],
  ["charque", "carne seca", "dried beef"],
  ["calabresa", "chorizo", "sausage"],
  ["linguica", "chorizo", "sausage"],
  ["queijo", "queso", "cheese"],
  ["macaxeira", "mandioca", "cassava"],
  ["mandioca", "mandioca", "cassava"],
  ["batata", "papa", "potato"],
  ["feijao", "porotos", "beans"],
  ["arroz", "arroz", "rice"],
  ["salada", "ensalada", "salad"],
  ["caldinho", "caldo", "broth"],
  ["caldo", "caldo", "broth"],
  ["moqueca", "guiso con leche de coco", "coconut milk stew"],
  ["pastel", "empanada frita", "fried pastry"],
  ["tapioca", "tapioca", "tapioca crepe"],
  ["cuscuz", "cuscús de maíz", "corn couscous"],
  ["frito", "frito", "fried"],
  ["frita", "frita", "fried"],
  ["assado", "asado", "grilled"],
  ["brasa", "a la parrilla", "grilled"],
  ["empanado", "empanado", "breaded"],
  ["cerveja", "cerveza", "beer"],
  ["lata", "lata", "can"],
  ["suco", "jugo", "juice"],
  ["refrigerante", "gaseosa", "soda"],
  ["agua", "agua", "water"],
  ["gelo", "hielo", "ice"],
  ["coco", "coco", "coconut"],
  ["abacaxi", "ananá", "pineapple"],
  ["maracuja", "maracuyá", "passion fruit"],
  ["morango", "frutilla", "strawberry"],
  ["limao", "lima", "lime"],
  ["laranja", "naranja", "orange"],
  ["manga", "mango", "mango"],
  ["caju", "marañón", "cashew fruit"],
  ["acai", "açaí", "açaí"],
  ["sorvete", "helado", "ice cream"],
  ["cadeira", "silla", "chair"],
  ["mesa", "mesa", "table"],
];

/**
 * Pista do que é o item ou a categoria, no idioma do visitante.
 * "" quando o idioma é português ou quando não há nada no glossário.
 */
export function dica(i: Idioma, nome: string): string {
  if (i === "pt") return "";
  const k = i === "es" ? 0 : 1;
  const limpo = semAcento(nome);
  const inteiro = NOMES[limpo];
  if (inteiro) return inteiro[k];
  const achados: string[] = [];
  let resto = ` ${limpo} `;
  for (const [pt, es, en] of TERMOS) {
    if (!resto.includes(` ${pt} `)) continue;
    resto = resto.replace(` ${pt} `, "  ");
    const v = k === 0 ? es : en;
    if (!achados.includes(v)) achados.push(v);
    if (achados.length === 4) break;
  }
  return achados.join(", ");
}

/** Categoria no idioma do visitante (ou o próprio nome, se não estiver no glossário). */
export function nomeCategoria(i: Idioma, nome: string): string {
  if (i === "pt") return nome;
  return NOMES[semAcento(nome)]?.[i === "es" ? 0 : 1] ?? nome;
}
