# -*- coding: utf-8 -*-
"""
紅月の剣士 (Kōgetsu no Kenshi) — « Les Lames de la Lune Rouge »
Épisode 1 : 蒼き焔 — « La Flamme bleue »

Scénario + découpage. Chaque entrée fait avancer le curseur temporel.
  SH(name)        -> changement de plan (le moteur de rendu dessine ce plan)
  L(who, ...)     -> réplique doublée (voix VOICEVOX) + sous-titre FR
  W(s)            -> pause
  M(name)         -> marqueur (synchronise un effet visuel)
  X(name, ...)    -> effet sonore
  T(jp, fr, d)    -> texte à l'écran (titre de technique, carton)
"""

# Personnages -> voix VOICEVOX (style id) et réglages par défaut
VOICES = {
    'ren':     dict(name='蓮',   fr='Ren',        styles={'n': 11, 'shout': 40, 'sad': 41, 'joy': 39},
                    speed=0.97, pitch=-0.075, inton=1.25, style_pitch={'joy': -0.05}),
    'suzu':    dict(name='鈴',   fr='Suzu',       styles={'n': 94, 'angry': 95, 'weak': 98, 'shy': 97, 'whisper': 96},
                    speed=1.02, pitch=0.0, inton=1.2),
    'demon':   dict(name='朧月', fr='Oborozuki',  styles={'n': 13, 'cold': 82, 'joy': 83, 'sad': 85, 'whisper': 86},
                    speed=0.9, pitch=-0.08, inton=1.35),
    'narr':    dict(name='語り', fr='Narrateur',  styles={'n': 52},
                    speed=0.9, pitch=-0.05, inton=1.1),
    'master':  dict(name='師匠', fr='Maître',     styles={'n': 42},
                    speed=0.88, pitch=-0.04, inton=1.1),
    'mystery': dict(name='？？？', fr='???',      styles={'n': 101},
                    speed=0.85, pitch=-0.06, inton=1.2),
}

SCRIPT = []
def SH(name): SCRIPT.append(('shot', name))
def W(s): SCRIPT.append(('wait', s))
def M(name): SCRIPT.append(('mark', name))
def X(name, gain=1.0, dt=0.0): SCRIPT.append(('sfx', name, gain, dt))
def T(jp, fr, d, style='tech'): SCRIPT.append(('text', jp, fr, d, style))
def L(who, jp, fr, say=None, style='n', speed=None, pitch=None, inton=None, vol=1.0, gap=0.25, overlap=0.0):
    SCRIPT.append(('line', dict(who=who, jp=jp, fr=fr, say=say or jp, style=style, speed=speed,
                                pitch=pitch, inton=inton, vol=vol, gap=gap, overlap=overlap)))
def SCENE(name, music): SCRIPT.append(('scene', name, music))

# ───────────────────────────── PROLOGUE ─────────────────────────────
SCENE('prologue', 'prologue')
SH('open_moon'); W(4.5)
L('narr', '千年の昔より、夜は鬼のものだった。',
  'Depuis mille ans, la nuit appartient aux démons.',
  say='せんねんのむかしより、よるは、おにのものだった。')
W(0.5); SH('open_village'); W(0.9)
L('narr', '人を喰らい、血を啜り、闇に笑う異形の者たち。',
  'Des créatures difformes qui dévorent les hommes,\nboivent leur sang et rient dans les ténèbres.',
  say='ひとをくらい、ちをすすり、やみにわらう、いぎょうのものたち。')
W(0.8); SH('open_hill'); X('shing', 0.8, 1.6); W(1.4)
L('narr', 'だが、刃を握り、鬼に立ち向かう者たちがいた。',
  "Mais certains ont pris la lame pour leur faire face.",
  say='だが、やいばをにぎり、おにに、たちむかうものたちがいた。')
W(0.5)
L('narr', '人は彼らを、こう呼ぶ――',
  'On les appelle…',
  say='ひとはかれらを、こう、よぶ。')
W(0.3)

# ───────────────────────────── TITRE ─────────────────────────────
SCENE('title', 'title')
SH('op_ren'); X('fire', 0.8, 0.2); X('boom', 0.7, 0.0); W(3.4)
SH('op_suzu'); X('petal', 0.8, 0.2); X('boom', 0.6, 0.0); W(3.4)
SH('op_demon'); X('eye', 0.8, 0.3); X('boom', 0.6, 0.0); W(3.4)
SH('op_clash'); X('clash', 1.0, 0.6); X('clash', 0.9, 1.5); W(3.6)
SH('title'); X('slash_big', 1.0, 0.05); X('boom', 1.0, 0.12); W(1.3)
L('narr', '紅月の剣士。', '« Les Lames de la Lune Rouge »', say='こうげつのけんし。', inton=1.3)
W(1.6); M('ep'); X('bell', 0.7); W(4.0)

# ───────────────────────────── FORÊT DE BAMBOUS ─────────────────────────────
SCENE('forest', 'forest')
SH('forest_track'); W(4.6)
SH('ren_card'); X('card', 0.9); W(3.4)
SH('ren_forest')
W(0.6)
L('suzu', '遅いわよ、蓮。', 'Tu es en retard, Ren.', say='おそいわよ、れん。')
W(0.3)
L('ren', '……鈴か。', '… Suzu.', say='すずか。', speed=0.9)
W(0.4)
SH('suzu_branch'); W(1.3); M('jump'); X('whoosh', 0.7); W(0.9); X('land', 0.8); W(0.7)
SH('suzu_card'); X('card', 0.9); W(3.4)
SH('suzu_talk')
L('suzu', '北の村で、また人が消えた。三十人よ。一晩で。',
  'Au village du nord, des gens ont encore disparu.\nTrente. En une seule nuit.',
  say='きたのむらで、また、ひとがきえた。さんじゅうにんよ。ひとばんで。')
W(0.4)
SH('ren_forest2')
L('ren', '……奴だ。朧月。', '… C\'est lui. Oborozuki.', say='やつだ。おぼろづき。', speed=0.92)
W(0.5)
SH('two_shot')
L('suzu', '家族の仇……だったわね。', 'C\'est lui qui a tué ta famille… c\'est ça ?',
  say='かぞくの、かたき、だったわね。', speed=0.95)
W(0.5)
SH('ren_memory'); X('heartbeat', 0.55)
L('ren', 'あの夜、赤い月の下で……奴は笑っていた。',
  'Cette nuit-là, sous la lune rouge…\nil riait.',
  say='あのよる、あかいつきのしたで、やつは、わらっていた。', style='sad', speed=0.92)
W(0.4)
SH('ren_fist'); X('grip', 0.9, 0.2)
L('ren', '今度こそ、この刃で奴を斬る。', 'Cette fois, je le tranche avec cette lame.',
  say='こんどこそ、このやいばで、やつをきる。')
W(0.5)
SH('suzu_talk2')
L('suzu', '一人で突っ走らないでよ。死んだら許さないから。',
  'Ne fonce pas tout seul.\nSi tu meurs, je ne te le pardonnerai jamais.',
  say='ひとりで、つっぱしらないでよ。しんだら、ゆるさないから。')
W(0.4)
SH('ren_smile')
L('ren', '……ああ。', '… Ouais.', say='ああ。', style='n', speed=0.85)
W(1.0)
SH('moon_turn'); X('gust', 1.0, 0.3); X('sting', 0.8, 1.6); W(3.4)

# ───────────────────────────── LE DÉMON ─────────────────────────────
SCENE('demon', 'demon')
SH('rooftop_wide'); W(1.6)
L('demon', 'ふふふ……今宵は、月が美しい。', 'Hé hé hé… La lune est magnifique, ce soir.',
  say='ふふふ。こよいは、つきが、うつくしい。', style='joy', speed=0.85)
W(0.4)
SH('demon_eyes'); X('eye', 1.0, 0.25); W(2.0)
SH('demon_talk')
L('demon', '鬼狩りの小僧どもか。わざわざ餌になりに来るとは。',
  'Des petits chasseurs de démons ?\nVenir jusqu\'ici pour me servir de repas…',
  say='おにがりの、こぞうどもか。わざわざ、えさになりにくるとは。')
W(0.3)
SH('ren_angry')
L('ren', '朧月！　十年前の夜を、忘れたとは言わせない！',
  'Oborozuki ! Ne me dis pas que tu as oublié\ncette nuit, il y a dix ans !',
  say='おぼろづき！じゅうねんまえのよるを、わすれたとは、いわせない！', style='shout')
W(0.3)
SH('demon_talk2')
L('demon', '十年前？　喰った人間の顔など、いちいち覚えておらぬわ。',
  'Il y a dix ans ? Je ne retiens pas le visage\nde chaque humain que j\'ai dévoré.',
  say='じゅうねんまえ？くったにんげんのかおなど、いちいち、おぼえておらぬわ。', style='cold')
W(0.3)
SH('sword_draw'); X('draw', 1.0, 0.3); W(0.5)
L('ren', '貴様ァ……！', 'Espèce de… !', say='きさまぁっ！', style='shout', speed=0.9)
W(0.7)
SH('demon_card'); X('card', 0.9); W(3.4)

# ───────────────────────────── COMBAT 1 ─────────────────────────────
SCENE('fight', 'fight')
SH('suzu_ready')
L('suzu', '蓮、下がって！', 'Ren, recule !', say='れん、さがって！', style='angry')
W(0.15)
SH('suzu_attack'); X('whoosh', 0.8)
L('suzu', '桜花流・壱ノ型――', 'Style de la Fleur de cerisier — Première forme…',
  say='おうかりゅう、いちのかた。', style='angry', speed=1.05)
M('petals')
L('suzu', '花吹雪！', 'Tempête de pétales !', say='はなふぶき！', style='angry', inton=1.5)
X('slash', 0.8, 0.05); X('slash', 0.8, 0.35); X('slash', 0.9, 0.62); X('slash', 1.0, 0.9); W(1.5)
SH('demon_threads')
L('demon', '無駄だ。', 'Inutile.', say='むだだ。', style='cold')
W(0.15)
L('demon', '妖術――紅蜘蛛の檻。', 'Sortilège : la Cage de l\'araignée écarlate.',
  say='ようじゅつ、べにぐものおり。', style='cold')
M('web'); X('threads', 1.0); W(1.0)
SH('suzu_hit'); X('impact', 1.0, 0.1); X('crash', 0.8, 0.55); W(1.8)
SH('ren_shout')
L('ren', '鈴ッ！', 'Suzu !', say='すずっ！', style='shout')
W(0.2)
SH('demon_blade'); X('threads', 0.7, 0.2)
L('demon', '糸よ――刃となれ。', 'Fils… devenez lame.', say='いとよ、やいばとなれ。', style='cold')
M('blade'); X('forge', 1.0, -0.05); W(1.0)
SH('duel_charge'); X('dash', 0.7, 0.0); X('swing', 0.8, 0.62); X('swing', 0.7, 0.66); X('clash_big', 1.0, 0.85); W(1.7)
SH('duel_exchange')
for c, g in [(0.45, 1.0), (1.05, 0.95), (1.62, 1.0), (2.2, 0.95)]:
    X('swing', 0.8, c - 0.16); X('clash', g, c)
X('swing', 0.8, 2.66); X('swing', 0.7, 2.7); X('clash_big', 1.0, 2.85); W(3.5)
SH('duel_lock'); X('grind', 0.9, 0.0)
L('demon', 'その程度か、小僧？', 'C\'est tout ce que tu as, gamin ?', say='そのていどか、こぞう？', style='cold', speed=0.95)
W(0.1)
L('ren', 'まだだッ！', 'Pas encore !', say='まだだっ！', style='shout')
W(0.35)
SH('duel_break'); X('swing_big', 1.0, 0.25); X('slash_big', 0.6, 0.45); X('land', 0.8, 1.05); W(1.7)
SH('ren_tech1'); X('fire', 0.9)
L('ren', '蒼炎流・弐ノ型――', 'Style de la Flamme bleue — Deuxième forme…',
  say='そうえんりゅう、にのかた。', style='shout', speed=1.05)
M('swallows')
L('ren', '蒼燕！', 'Hirondelles d\'azur !', say='あおつばめ！', style='shout', inton=1.5)
X('slash', 0.9, 0.0); X('slash', 0.9, 0.3); X('fire', 0.7, 0.3); X('slash', 1.0, 0.6); W(1.4)
SH('demon_laugh')
L('demon', '遅い、遅いぞ、小僧！', 'Trop lent ! Bien trop lent, gamin !',
  say='おそい、おそいぞ、こぞう！', style='joy', speed=1.0)
W(0.1)
SH('ren_hit'); X('threads', 0.8); X('impact', 1.0, 0.35); X('crash', 0.7, 0.8); W(1.8)
SH('ren_down'); X('heartbeat', 0.7); W(1.4)
SH('demon_taunt')
L('demon', '人間は脆い。だからこそ、美しい。', 'Les humains sont fragiles.\nC\'est ce qui les rend si beaux.',
  say='にんげんは、もろい。だからこそ、うつくしい。')
W(0.4)
L('demon', '安心しろ。貴様の家族と、同じ場所へ送ってやる。',
  'Rassure-toi. Je vais t\'envoyer\nrejoindre ta famille.',
  say='あんしんしろ。きさまのかぞくと、おなじばしょへ、おくってやる。', style='cold')
W(0.8)

# ───────────────────────────── SOUVENIR ─────────────────────────────
SCENE('flashback', 'flashback')
SH('flashback'); X('bell', 0.6, 0.2); W(1.8)
L('master', '蓮よ。怒りで振るう刃は、何も斬れぬ。',
  'Ren. Une lame brandie par la colère\nne tranche rien.',
  say='れんよ。いかりでふるう、やいばは、なにもきれぬ。')
W(0.9)
L('master', '守りたいものを想え。その想いこそが、炎となるのじゃ。',
  'Pense à ce que tu veux protéger.\nC\'est ce sentiment qui devient la flamme.',
  say='まもりたいものを、おもえ。そのおもいこそが、ほのおとなるのじゃ。')
W(1.2)
SH('suzu_hurt')
L('suzu', '蓮……立って……', 'Ren… relève-toi…', say='れん。たって。', style='weak', speed=0.85)
W(0.8)
SH('ren_eye'); X('ignite', 1.0, 0.5); W(2.6)
SH('ren_rise'); X('aura', 1.0)
L('ren', '……そうか、師匠。やっと分かった。', '… Je vois, Maître. J\'ai enfin compris.',
  say='そうか、ししょう。やっと、わかった。', speed=0.92)
W(0.4)
L('ren', '俺はもう、誰も失わない！', 'Je ne perdrai plus jamais personne !',
  say='おれはもう、だれもうしなわない！', style='shout')
W(0.5)
SH('demon_shock')
L('demon', '何だ……その炎は……！？', 'Qu\'est-ce que… c\'est que cette flamme… ?!',
  say='なんだ、そのほのおは！？', style='n', speed=0.95)
W(0.5)

# ───────────────────────────── CONTRE-ATTAQUE ─────────────────────────────
SCENE('counter', 'counter')
SH('ren_cut_threads'); X('threads', 0.9); X('slash', 1.0, 0.5); X('fire', 0.8, 0.5); X('slash', 1.0, 0.9); X('fire', 0.8, 0.9); X('slash', 1.0, 1.3); W(2.2)
SH('demon_shock2')
L('demon', '俺の糸を……焼き斬っただと！？', 'Il a brûlé… et tranché mes fils ?!',
  say='おれのいとを、やききっただと！？', style='n', speed=0.95)
W(0.3)
SH('suzu_rise'); X('whoosh', 0.6)
L('suzu', '蓮、道は私が開く！', 'Ren ! Je t\'ouvre la voie !', say='れん、みちは、わたしがひらく！', style='angry')
W(0.1)
SH('suzu_attack2'); X('whoosh', 0.8)
L('suzu', '桜花流・参ノ型――', 'Style de la Fleur de cerisier — Troisième forme…',
  say='おうかりゅう、さんのかた。', style='angry', speed=1.05)
M('petals2')
L('suzu', '散華！', 'Floraison éphémère !', say='さんげ！', style='angry', inton=1.5)
X('slash', 0.9, 0.0); X('slash', 0.9, 0.25); X('petal', 0.8, 0.2); X('slash', 1.0, 0.5); W(1.4)
SH('demon_hit'); X('impact', 1.0, 0.1); X('crash', 0.6, 0.5); W(1.8)

# ───────────────────────────── FORME ULTIME ─────────────────────────────
SCENE('final', 'final')
SH('ren_stance'); X('charge', 1.0)
L('ren', '蒼炎流・終ノ型……', 'Style de la Flamme bleue — Forme ultime…',
  say='そうえんりゅう、ついのかた。', style='n', speed=0.82, pitch=-0.03, inton=1.1)
W(0.6)
SH('demon_roar'); X('threads', 1.0, 0.1)
L('demon', '来い、小僧ォォ！', 'Viens, gamin !', say='こい、こぞうっ！', style='cold', inton=1.6)
W(0.2)
SH('ren_stance2')
L('ren', '天穿ち！！', 'Perce-Ciel !!', say='あまうがち！', style='shout', inton=1.7, vol=1.1)
SH('dash'); X('dash', 1.0); W(0.9)
SH('final_clash'); X('swing_big', 0.9, 0.18); X('clash_big', 1.0, 0.3); X('shatter', 1.0, 0.36); W(1.25)
SH('impact_frames'); X('impact_big', 1.0); W(1.5)
SH('moon_split'); X('slash_big', 1.0, 0.1); W(2.6)
SH('aftermath'); W(2.0)
SH('demon_crumble'); X('crumble', 0.8, 0.3)
L('demon', '馬鹿な……この俺が……', 'Impossible… Moi…', say='ばかな。このおれが。', style='sad', speed=0.85)
W(0.5)
L('demon', '月が……消える……', 'La lune… s\'efface…', say='つきが、きえる。', style='sad', speed=0.8)
W(1.6)
SH('sheath'); X('sheath', 1.0, 0.9)
W(1.1)
L('ren', '……終わりだ。', '… C\'est terminé.', say='おわりだ。', style='sad', speed=0.85)
W(1.6)

# ───────────────────────────── AUBE ─────────────────────────────
SCENE('dawn', 'dawn')
SH('dawn_wide'); W(4.6)
SH('suzu_dawn')
L('suzu', '……やったじゃない、蓮。', '… Tu l\'as fait, Ren.', say='やったじゃない、れん。', speed=0.95)
W(0.4)
SH('ren_dawn')
L('ren', 'お前がいたからだ。', 'C\'est grâce à toi.', say='おまえが、いたからだ。', style='joy')
W(0.4)
SH('suzu_blush')
L('suzu', 'な、何よ、急に……！', 'Q-qu\'est-ce qui te prend, d\'un coup… ?!', say='な、なによ、きゅうに！', style='shy')
W(1.0)
SH('ren_sunrise'); W(1.4)
L('ren', '師匠……見ててくれたか。', 'Maître… vous m\'avez vu ?', say='ししょう。みててくれたか。', style='n', speed=0.9)
W(1.4)
L('suzu', '帰ろう、蓮。みんなが待ってる。', 'Rentrons, Ren. Tout le monde nous attend.',
  say='かえろう、れん。みんなが、まってる。', style='n', speed=0.95)
W(2.2)

# ───────────────────────────── TEASER ─────────────────────────────
SCENE('tease', 'tease')
SH('tease_castle'); W(1.2)
L('narr', 'だが――これは、始まりに過ぎなかった。', 'Mais ce n\'était que le commencement.',
  say='だが、これは、はじまりに、すぎなかった。')
W(0.6)
SH('tease_eyes'); X('eye', 0.9, 0.3); W(1.2)
L('mystery', '朧月が斬られたか。……面白い。', 'Oborozuki a été tranché ?… Intéressant.',
  say='おぼろづきが、きられたか。おもしろい。')
W(1.8)
SH('endcard'); X('bell', 0.8, 0.3); W(6.0)
SCENE('credits', 'credits')
SH('credits'); W(12.0)
SH('black'); W(1.0)
