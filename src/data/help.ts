/**
 * How the app works, for the questions about the app itself. Update it when a screen changes: it names buttons.
 * Keys: starts of words without accents that must all appear; `|` = any of these, `_` = a space.
 * The key with most words wins, so the more precise question gets the more precise answer.
 */
const HOW = 'como|donde|puedo|puede|quiero';
const DEL = 'borr|elimin';

export const HELP: { k: string[]; t: string }[] = [
  // What it is
  { k: ['de_que va app|aplicacion|libreta', 'app|aplicacion|libreta trata|sirve|funciona|consiste|hace', 'que_es app|aplicacion|libreta', 'para_que app|aplicacion|libreta'],
    t: 'Libreta Gym es tu libreta de gimnasio. Apuntas tus series y ella te enseña lo que hiciste la última vez, te dice cuándo subir peso, qué toca hoy y qué músculos se quedan cortos. Tiene tres pestañas: Entrenar, para empezar; Historial, con tus entrenos pasados; y Progreso, con tu semana, tus músculos, tus rangos y tu cuerpo.' },
  { k: ['primeros_pasos', 'como|donde empiezo|empezar|empieza', 'soy_nuev', 'no_se us', 'como us app|aplicacion|libreta', 'como iniciar|empezar entren|sesion'],
    t: 'Crea tu rutina en Entrenar o pulsa «Empezar entrenamiento» y elige qué músculos trabajas. Añade ejercicios y escribe kilos y repeticiones: cada serie se guarda sola. Al acabar, pulsa «Terminar entrenamiento».' },
  { k: ['eres ia|robot|chatgpt|persona|humano|real|inteligencia', 'quien_eres', 'que_eres', 'que_puedes', 'que_me_puedes', 'que_sabes', 'que_te_puedo', 'que_puedo_pregunt', 'ayuda', 'como_funcionas'],
    t: 'Soy el entrenador de Libreta Gym. Sé cómo funciona la app, miro tus entrenos y resuelvo dudas básicas de gimnasio, todo dentro del móvil y sin internet. No soy una persona y no sé charlar de otros temas. A veces puedo entender mal una pregunta: si pasa, dímela con otras palabras.' },
  { k: ['internet', 'wifi', 'sin_conexion', 'offline', 'sin_datos_moviles', 'gratis', 'anuncio', 'publicidad', 'suscripcion', 'app|aplicacion pagar|pago|precio|cuesta|vale', 'una_cuenta', 'sin_cuenta', 'registrarme', 'privacidad', 'quien ve|mira datos|entrenos', 'donde guardan|guarda|estan datos|entrenos'],
    t: 'Libreta Gym es gratis, sin anuncios y sin cuenta. Funciona sin internet y tus entrenos solo se guardan en tu móvil: la conexión solo se usa para buscar actualizaciones. Por eso conviene sacar una copia de vez en cuando, en Ajustes › Copias y datos.' },
  { k: ['quien hizo|hecho|creo|creado app|aplicacion|libreta', 'codigo_abierto', 'open_source', 'github'],
    t: 'Libreta Gym es de código abierto, con licencia MIT: el código está publicado en GitHub y cualquiera puede verlo, usarlo y cambiarlo.' },
  { k: ['instal app|aplicacion|libreta', 'caduca', 'renov app|aplicacion|libreta', 'android|iphone descarg|instal|funciona|vale'],
    t: 'Hay versión para Android y para iPhone con iOS 16.4 o posterior. En iPhone se instala con tu Apple ID y, si es gratis, hay que renovarla cada 7 días instalándola encima. No la borres para renovarla: al borrarla se van tus datos.' },
  { k: ['actualiz', 'actualizacion', 'version app|aplicacion|libreta|nueva|tengo|ultima', 'que_version'],
    t: 'La app busca actualizaciones sola al abrirla, las descarga y las pone la próxima vez que la abres. Tus datos no cambian. También puedes pulsar «Buscar actualizaciones» en Ajustes. Si el cambio es muy grande, hay que descargar la app nueva e instalarla encima sin borrar la que tienes. En iPhone, actualizar no alarga los 7 días de la firma.' },
  { k: ['modo_oscuro', 'modo_claro', 'tema_oscuro', 'tema_claro', 'fondo_negro', 'fondo_blanco'], t: 'La app usa el mismo modo claro u oscuro que tengas puesto en el móvil. No se cambia aparte.' },
  { k: ['libras', 'lbs'], t: 'De momento la app solo trabaja en kilos.' },

  // Routines
  { k: [`crear|montar|nueva|anadir rutina`, `${HOW} hago|hacer|creo|pongo rutina`],
    t: 'En Entrenar, pulsa «Crear mi rutina» o «Nueva rutina». Marca qué días entrenas y te propongo cómo repartirte; elige esa división u otra, y si quieres te pongo los ejercicios. Después puedes cambiar lo que quieras.' },
  { k: [`${HOW} cambi|edit|modific|ajust rutina|division`, `${HOW} cambi|pon|asign|elij|eleg dias|dia`, 'editar rutina', 'anadir|agregar rutina ejercicio'],
    t: 'En Entrenar, pulsa «Editar» junto al nombre de tu rutina. Toca un día para elegir qué sesión haces y la división para cambiarla. Abre una sesión para añadir ejercicios o cambiar series y repeticiones; en sus tres puntos puedes moverla, duplicarla o eliminarla.' },
  { k: [`${DEL}|quitar rutina`], t: 'En Entrenar, pulsa «Editar» junto a la rutina y baja hasta «Eliminar rutina». Los entrenos que ya hiciste no se borran.' },

  // During the session
  { k: [`${HOW} peso|kilos|kg|serie|series|repeticiones|reps apunt|anot|registr|met|guard|escrib|pon`],
    t: 'Dentro del entreno, escribe los kilos y las repeticiones: la serie se guarda sola, sin confirmar nada. Con «+ Serie» añades otra y con ↺ repites los números de la última vez.' },
  { k: [`${HOW} rir apunt|anot|registr|met|pon|marc|cambi`, 'boton rir'],
    t: 'Toca la casilla RIR de la serie hasta que salga cuántas repeticiones te quedaban. El 0 es llegar al fallo. Es opcional, pero con el RIR el análisis acierta más.' },
  { k: ['por_lado', 'por_mano', 'cada_lado', 'cada_mano', 'un_lado', 'izquierda|izquierdo derecha|derecho', 'un_brazo', 'una_pierna', 'cada mancuerna', 'peso_total'],
    t: 'En los tres puntos del ejercicio, «Cómo apunto el peso» te deja elegir entre total, por lado o por mano. Para llevar cada brazo o pierna aparte, elige «Apuntar por lado (izq. / der.)».' },
  { k: [`${HOW} superserie`, 'hacer|poner|crear superserie'],
    t: 'En los tres puntos del primer ejercicio, elige «Superserie con el siguiente». El contador no te pedirá descanso entre los dos. Para separarlos, usa «Sacar de la superserie».' },
  { k: [`${HOW} calentamiento`, 'apuntar|marcar|poner calentamiento'],
    t: 'Pulsa «+ Calentamiento» en el ejercicio, o toca el número de una serie para cambiarla. Los calentamientos no cuentan en tus series ni en tus récords.' },
  { k: [`${DEL}|quitar serie`, 'nota serie', 'nota ejercicio'],
    t: 'Mantén pulsado el número de la serie: puedes eliminarla, añadirle una nota o marcarla como calentamiento.' },
  { k: [`${HOW} quit|borr|elimin|sustitu|orden|mov|cambi|sub|baj ejercicio|ejercicios`, 'ejercicio|ejercicios solo sube|mueve|cambia', 'orden ejercicios'],
    t: 'En los tres puntos del ejercicio puedes sustituirlo, subirlo, bajarlo o quitarlo de la sesión. El que empiezas sube solo a su puesto; si no te gusta, apágalo en Ajustes › Durante el entreno.' },
  { k: ['no_encuentro|no_sale|no_aparece|no_esta ejercicio|maquina', 'buscar|busco ejercicio|ejercicios|maquina', 'crear|nuevo|propio|inventar ejercicio', 'cuantos_ejercicios hay|tiene|trae', `${HOW} anad|agreg|cre ejercicio|ejercicios`],
    t: 'Pulsa «Añadir ejercicio» y búscalo como lo llamas en el gimnasio, por ejemplo «peck deck» o «contractora». Hay más de 400 y puedes filtrar por músculo o material. Si no está, pulsa «Crear», arriba a la derecha.' },
  { k: ['matrix'], t: 'Al añadir un ejercicio, el botón «Matrix» deja solo los que se hacen en máquinas de esa marca y te dice en cuál. Si tu gimnasio tiene otra marca, busca el ejercicio por su nombre: es el mismo.' },
  { k: ['favorito', 'favoritos', 'estrella'], t: 'Toca la estrella de un ejercicio para hacerlo favorito. Después, al añadir ejercicios, «★ Favoritos» te enseña solo esos.' },
  { k: ['experto', 'ficha maquina', 'asiento', 'altura maquina'], t: 'Con el modo experto puedes guardar en cada máquina el asiento, el agarre y el gimnasio, y lo ves la próxima vez. Se enciende y se apaga en Ajustes › Durante el entreno.' },
  { k: ['sube_peso aviso|sale|pone|dice|mensaje|significa', 'cuando|como sabe subir_peso', 'flecha', 'cuando subir|subo peso'],
    t: 'Cuando llegas al tope de repeticiones en todas tus series, sale «⬆ Sube peso» con los kilos que toca probar. Si llegaste sin guardarte nada, primero te pide repetir ese peso con 1 en recámara.' },
  { k: ['repeticiones objetivo', 'rango repeticiones|reps'], t: 'Las repeticiones objetivo son las que pongas en tu rutina. Si no pones ninguna, con el modo Focus lo normal es de 8 a 12.' },
  { k: ['cuanto_tiempo|tiempo_total llevo|sesion|entreno', 'reloj sesion|entreno'], t: 'El tiempo total sale arriba durante toda la sesión. Puedes quitarlo en Ajustes › Durante el entreno.' },
  { k: [`${HOW} termin|acab|finaliz|cerr entreno|entrenamiento|sesion`, 'olvid terminar'],
    t: 'Pulsa «Terminar entrenamiento», al final de la sesión. Si se te olvidó hacerlo a su hora, termínalo y corrige la duración con «Corregir fecha y duración».' },
  { k: ['descartar|cancelar sesion|entreno|entrenamiento'], t: 'Abre la sesión y baja hasta «Descartar sesión». Se borran sus series y no se puede deshacer.' },
  { k: ['cierro|cerrar|salgo|salir app|aplicacion', 'se_cierra', 'sin_bateria'], t: 'No pierdes nada: todo se guarda en cada cambio. Si cierras la app a mitad de un entreno, al volver pulsa «Continuar» en Entrenar.' },

  // Rest
  { k: ['contador', 'cronometro', 'temporizador', 'timer', 'cambi|ajust|fij|elegir descanso|descansos', `${HOW} pon|quit|apag descanso|descansos`],
    t: 'El contador de descanso arranca solo al completar una serie. Toca ⏱ en un ejercicio para cambiar su tiempo. En Ajustes › Descanso puedes poner el mismo para todos o hacer que no arranque solo.' },
  { k: ['suena', 'sonido', 'alarma', 'timbre', 'pitido', 'volumen_del sonido', 'en_silencio'],
    t: 'En Ajustes › Descanso eliges si suena al terminar y con qué volumen. Suena aunque el móvil esté en silencio o bloqueado. Si no lo oyes, mira que «Sonido al terminar» esté encendido y sube el volumen ahí.' },
  { k: ['notificacion', 'notificaciones', 'aviso|avisos|avisa quit|apag|llega|llegan|descanso|activ|no', 'espabila'],
    t: 'La app te avisa al acabar el descanso, si descansas el doble de lo que toca y, un rato después de entrenar, con tu resumen. Si no te llega nada, permite las notificaciones de Libreta Gym en los ajustes de tu móvil. Los avisos de descansar de más se apagan en Ajustes › Descanso.' },
  { k: ['isla_dinamica', 'la_isla', 'isla contador|sale|descanso'], t: 'En los iPhone con isla dinámica, el contador de descanso sale ahí aunque estés en otra app. La app tiene que estar instalada suelta: dentro de LiveContainer no funciona.' },

  // Past sessions
  { k: [`${HOW} cambi|correg|corrij|edit|modific|arregl entreno|entrenamiento|sesion`, 'cambi|correg|corrij|edit|modific fecha|duracion', 'entreno|entrenamiento pasado|anterior|viejo|antiguo'],
    t: 'Abre el entreno en Historial y cambia lo que quieras: se guarda solo. Con «Corregir fecha y duración» arreglas el día, la hora y cuánto duró.' },
  { k: [`${DEL} entreno|entrenos|entrenamiento|sesion`], t: 'Abre el entreno en Historial y baja hasta «Eliminar entrenamiento». No se puede deshacer.' },
  { k: ['repetir|repito|repite entreno|entrenamiento|sesion'], t: 'En Entrenar, abajo del todo, «Repetir» tiene tus últimos entrenos: toca uno y empiezas con los mismos ejercicios y series.' },
  { k: ['grafica', 'graficas', 'evolucion ejercicio', 'historial ejercicio', 'comparar sesion|sesiones|entrenos', `${HOW} ver historial|progreso|evolucion`],
    t: 'En los tres puntos de un ejercicio, «Ver historial y progreso» te enseña sus gráficas y todas sus sesiones; marca dos para compararlas. En la pestaña Historial están tus entrenos y en Progreso, el resumen.' },
  { k: ['dias entrenados', 'dias|dia he|llevo entrenado|entrenando', 'calendario', 'puntos anos|ano|mes'],
    t: 'En Entrenar, desliza el monigote y verás tus días entrenados. Cada toque cambia entre el último año, el mes y la última semana.' },
  { k: ['exigencia', 'recap', 'resultados sesion|entreno|ver', 'nota sesion|entreno'],
    t: 'Al terminar ves lo exigente que fue la sesión, de 0 a 100, y tus récords. Cuenta sobre todo lo cerca que estuviste del fallo y, menos, cuántas series hiciste y a qué ritmo. Puedes volver a verlo abriendo el entreno en Historial.' },

  // Progress
  { k: ['rango', 'rangos', 'hierro', 'bronce', 'platino', 'diamante', 'inmortal', 'monigote', 'muneco', 'top_1'],
    t: 'Los rangos comparan tu fuerza estimada con tu peso corporal y tu sexo. Van de Hierro a Bronce, Plata, Oro, Platino, Diamante, Inmortal, Nova y Top 1 %. Toca un músculo del monigote en Entrenar o mira Progreso › Rangos. Hace falta tu peso y tu sexo en el perfil, y no todos los ejercicios tienen rango.' },
  { k: ['nota semana', 'puntuacion', 'como calcul nota'],
    t: 'La nota de la semana va de 0 a 100 según tu objetivo. Si buscas músculo, mira sobre todo si haces suficientes series de cada músculo y también si te acercas al fallo. Está en Progreso › Semana.' },
  { k: ['objetivo semana', 'cambi|pon|eleg objetivo'], t: 'En Entrenar o en Progreso › Semana eliges si esta semana buscas ganar músculo, fuerza o mantener, y cuántos días. Tu nota se calcula con eso.' },
  { k: ['zona_clara', 'barras progreso|colores|significan', 'colores significan', 'series_efectivas', 'serie_efectiva', 'que_es volumen'],
    t: 'En Progreso, la zona clara de cada barra son las series recomendadas por semana. Cuentan las series de trabajo de cada músculo principal, no los calentamientos. El volumen es la suma de kilos por repeticiones.' },
  { k: ['analisis', 'como sabes', 'de_donde sacas'],
    t: 'En Progreso › Semana, el análisis se actualiza solo a partir de 4 entrenos. Mira tu fuerza, tus series, el RIR y el orden de los ejercicios para decirte qué te frena y qué cambiar.' },
  { k: ['aplicar', 'aplico', 'consejo cambi|rutina|deshac', 'cambia_mi_rutina'],
    t: 'En Progreso › Semana, los consejos que se pueden hacer en tu rutina llevan «Aplicar» y te enseñan antes qué cambia. Si no te convence, pulsa «Deshacer». Solo tocan tu rutina, nunca los entrenos ya hechos.' },
  { k: ['semana_suave', 'semana_de_descarga', 'descarga semana', 'deload'],
    t: 'Una semana suave es entrenar 7 días con la mitad de series y dejando 3 repeticiones en recámara. Si veo que casi todo baja a la vez, te la propongo en Progreso › Semana. Tu rutina no cambia y se quita sola.' },
  { k: ['focus', 'meseta'],
    t: 'El modo Focus busca de 12 a 20 series por semana en los músculos grandes, de 8 a 12 repeticiones, dejando 1 o 2 en recámara. Cambia tus objetivos, tu nota y los consejos, pero no tu rutina. Se enciende y se apaga en Ajustes › Modo Focus.' },

  // Profile and data
  { k: [`${HOW} apunt|anot|registr|met|pon|cambi mi_peso|peso_corporal`, 'pesarme', 'pesarse', 'me_peso', 'recordatorio peso', 'que|quit|apag pese'],
    t: 'Apunta tu peso en Progreso › Cuerpo. Pésate recién levantado, después de ir al baño y antes de desayunar. La app te lo recuerda una vez al mes; puedes apagarlo en tu perfil, en Ajustes.' },
  { k: ['foto', 'fotos', 'fotos_de_progreso', 'antes_y_despues'],
    t: 'En Progreso › Cuerpo puedes guardar fotos de frente, de lado y de espalda, y comparar dos. Se quedan solo en la app: no salen en tu galería ni van en las copias de seguridad. Para guardar una fuera, ábrela y pulsa «Compartir».' },
  { k: ['medidas', 'medirme', 'cinta_metrica', 'medir|mido|mide|apunt|anot|poner|pongo cintura|brazo|muslo|cadera|contorno'],
    t: 'En Progreso › Cuerpo, pulsa «Apuntar medidas» y rellena las que quieras: cintura, pecho, hombros, brazo, cadera, muslo o gemelo. Te dice por dónde pasar la cinta y cuánto has cambiado. Con una vez al mes basta.' },
  { k: [`${HOW} cambi|pon|edit nombre|sexo|perfil`, 'mi_perfil'], t: 'Entra en Ajustes y toca tu nombre, arriba. Ahí cambias el nombre, el peso corporal y el sexo.' },
  { k: ['ajustes donde|abrir|estan|encuentro', 'configuracion'], t: 'El botón «Ajustes» está arriba a la derecha, en la pestaña Entrenar.' },
  { k: ['copia', 'copias', 'backup', 'restaurar', 'cambi|nuevo movil|telefono|iphone', 'pasar datos|entrenos', 'perd|pierd datos|entrenos', `${DEL}|desinstal app|aplicacion`],
    t: 'En Ajustes › Copias y datos, «Crear copia» guarda todo menos las fotos en un archivo: déjalo en tu nube. En un móvil nuevo, instala la app y usa «Restaurar una copia». También hay copias automáticas de los últimos días, pero si borras la app se borran con ella.' },
  { k: ['excel', 'csv', 'exportar'], t: 'En Ajustes › Copias y datos, «Exportar historial» crea un archivo CSV para Excel, con una fila por serie.' },
  { k: ['datos ejemplo|demostracion|demo|falsos|prueba', 'entrenos no_son_mios|falsos|ejemplo', 'simul semanas|entrenos|4'],
    t: 'Al estrenar la app ves datos de ejemplo. Se quitan solos al empezar tu primer entreno, o con «Quitar» en Entrenar. En Ajustes › Ejemplo y pruebas puedes volver a verlos, mientras no tengas entrenos tuyos, o simular 4 semanas.' },
  { k: [`${DEL} datos`, `${DEL} todo`, 'empezar_de_cero', 'empezar_de_nuevo', 'resetear', 'reiniciar app|datos'],
    t: 'En Ajustes › Ejemplo y pruebas, «Borrar todos mis datos» quita tus entrenos, objetivos, notas, pesos y medidas. Se quedan tus rutinas, tus ejercicios propios, tus fotos y tu perfil. Antes guarda una copia automática por si te arrepientes.' },
  { k: ['tutorial'], t: 'Puedes repetirlo en Ajustes › Ejemplo y pruebas › «Ver el tutorial otra vez».' },
];
