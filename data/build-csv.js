// Hand-written list. Ratings are this game's own estimates, not EA's. League "Icons" = retired. Format: name;rating;extra positions;club;nation
import { writeFileSync } from 'node:fs';
const LEAGUES = { ENG: 'Premier League', ESP: 'LALIGA', ITA: 'Serie A', GER: 'Bundesliga', FRA: 'Ligue 1', KSA: 'Saudi Pro League', USA: 'MLS', ICO: 'Icons' };
const DATA = {
GK: `ENG|Alisson;89;;Liverpool;Brazil|David Raya;87;;Arsenal;Spain|Gianluigi Donnarumma;89;;Manchester City;Italy|Emiliano Martínez;85;;Aston Villa;Argentina|Jordan Pickford;84;;Everton;England|Nick Pope;82;;Newcastle;England|Robert Sánchez;80;;Chelsea;Spain
ESP|Thibaut Courtois;89;;Real Madrid;Belgium|Jan Oblak;88;;Atlético Madrid;Slovenia|Joan García;84;;Barcelona;Spain|Unai Simón;86;;Athletic Club;Spain|Álex Remiro;84;;Real Sociedad;Spain|David Soria;82;;Getafe;Spain
ITA|Yann Sommer;86;;Inter;Switzerland|Mike Maignan;87;;Milan;France|Mile Svilar;84;;Roma;Belgium|Marco Carnesecchi;82;;Atalanta;Italy|Alex Meret;82;;Napoli;Italy|David de Gea;83;;Fiorentina;Spain
GER|Manuel Neuer;84;;Bayern Munich;Germany|Gregor Kobel;86;;Borussia Dortmund;Switzerland
KSA|Yassine Bounou;85;;Al Hilal;Morocco|Édouard Mendy;82;;Al Ahli;Senegal
ICO|Lev Yashin;93;;Dynamo Moscow;Russia|Gianluigi Buffon;91;;Juventus;Italy|Iker Casillas;91;;Real Madrid;Spain|Peter Schmeichel;90;;Manchester United;Denmark|Edwin van der Sar;89;;Manchester United;Netherlands|Petr Čech;89;;Chelsea;Czechia|Oliver Kahn;90;;Bayern Munich;Germany|Dida;87;;Milan;Brazil`,
RB: `ENG|Reece James;84;CM;Chelsea;England|Jurriën Timber;83;CB;Arsenal;Netherlands|Ben White;82;CB;Arsenal;England|Pedro Porro;83;;Tottenham;Spain|Jeremie Frimpong;83;RW;Liverpool;Netherlands|Diogo Dalot;80;LB;Manchester United;Portugal|Matheus Nunes;80;CM;Manchester City;Portugal|Malo Gusto;79;;Chelsea;France|Tino Livramento;79;LB;Newcastle;England
ESP|Trent Alexander-Arnold;86;CM;Real Madrid;England|Jules Koundé;87;CB;Barcelona;France|Dani Carvajal;84;;Real Madrid;Spain|Marcos Llorente;83;CM;Atlético Madrid;Spain|Juan Foyth;80;CB;Villarreal;Argentina|Eric García;81;CB;Barcelona;Spain|José Ángel Carmona;78;;Sevilla;Spain
ITA|Denzel Dumfries;83;;Inter;Netherlands|Giovanni Di Lorenzo;82;CB;Napoli;Italy|Wesley;79;;Roma;Brazil|Zeki Çelik;78;;Roma;Türkiye|Raoul Bellanova;78;;Atalanta;Italy|Dodô;79;;Fiorentina;Brazil
FRA|Achraf Hakimi;89;;Paris Saint-Germain;Morocco
GER|Konrad Laimer;82;CM;Bayern Munich;Austria
ICO|Cafu;92;;Milan;Brazil|Philipp Lahm;91;LB;Bayern Munich;Germany|Javier Zanetti;91;LB,CM;Inter;Argentina|Lilian Thuram;90;CB;Juventus;France|Carlos Alberto;92;;Santos;Brazil|Gary Neville;86;;Manchester United;England|Maicon;87;;Inter;Brazil|Míchel Salgado;85;;Real Madrid;Spain`,
CB: `ENG|Virgil van Dijk;90;;Liverpool;Netherlands|William Saliba;88;;Arsenal;France|Gabriel Magalhães;88;;Arsenal;Brazil|Rúben Dias;87;;Manchester City;Portugal|Joško Gvardiol;84;LB;Manchester City;Croatia|Cristian Romero;84;;Tottenham;Argentina|Micky van de Ven;83;LB;Tottenham;Netherlands|Matthijs de Ligt;82;;Manchester United;Netherlands|Lisandro Martínez;82;;Manchester United;Argentina|Levi Colwill;81;LB;Chelsea;England|Sven Botman;81;;Newcastle;Netherlands|Murillo;82;;Nottingham Forest;Brazil
ESP|Éder Militão;85;RB;Real Madrid;Brazil|Antonio Rüdiger;85;;Real Madrid;Germany|Dean Huijsen;83;;Real Madrid;Spain|Pau Cubarsí;84;;Barcelona;Spain|Ronald Araújo;82;RB;Barcelona;Uruguay|José María Giménez;82;;Atlético Madrid;Uruguay|Robin Le Normand;82;;Atlético Madrid;Spain|Dani Vivian;82;;Athletic Club;Spain|Raúl Albiol;78;;Villarreal;Spain|Igor Zubeldia;80;;Real Sociedad;Spain
ITA|Alessandro Bastoni;87;;Inter;Italy|Francesco Acerbi;83;;Inter;Italy|Amir Rrahmani;84;;Napoli;Kosovo|Alessandro Buongiorno;84;;Napoli;Italy|Bremer;84;;Juventus;Brazil|Gianluca Mancini;83;;Roma;Italy|Evan Ndicka;82;;Roma;Ivory Coast|Fikayo Tomori;80;;Milan;England|Matteo Gabbia;81;;Milan;Italy
FRA|Marquinhos;87;;Paris Saint-Germain;Brazil|Willian Pacho;86;;Paris Saint-Germain;Ecuador
GER|Jonathan Tah;87;;Bayern Munich;Germany|Dayot Upamecano;85;;Bayern Munich;France|Nico Schlotterbeck;86;;Borussia Dortmund;Germany
KSA|Kalidou Koulibaly;83;;Al Hilal;Senegal
ICO|Franco Baresi;93;;Milan;Italy|Franz Beckenbauer;94;CM;Bayern Munich;Germany|Bobby Moore;91;;West Ham;England|Fabio Cannavaro;91;;Real Madrid;Italy|Alessandro Nesta;91;;Milan;Italy|Carles Puyol;90;RB;Barcelona;Spain|Rio Ferdinand;88;;Manchester United;England|Nemanja Vidić;88;;Manchester United;Serbia|John Terry;88;;Chelsea;England|Fernando Hierro;89;CM;Real Madrid;Spain|Laurent Blanc;88;;Manchester United;France|Lúcio;87;;Inter;Brazil|Gerard Piqué;87;;Barcelona;Spain|Jaap Stam;87;;Manchester United;Netherlands`,
LB: `ENG|Marc Cucurella;84;;Chelsea;Spain|Andrew Robertson;82;;Liverpool;Scotland|Milos Kerkez;80;;Liverpool;Hungary|Riccardo Calafiori;81;CB;Arsenal;Italy|Myles Lewis-Skelly;79;CM;Arsenal;England|Lewis Hall;80;;Newcastle;England|Rayan Aït-Nouri;80;;Manchester City;Algeria|Destiny Udogie;80;;Tottenham;Italy|Luke Shaw;79;CB;Manchester United;England
ESP|Alejandro Balde;83;;Barcelona;Spain|Álvaro Carreras;81;;Real Madrid;Spain|Ferland Mendy;80;;Real Madrid;France|David Hancko;82;CB;Atlético Madrid;Slovakia|José Gayà;81;;Valencia;Spain|Yuri Berchiche;79;;Athletic Club;Spain|Sergi Cardona;79;;Villarreal;Spain
ITA|Federico Dimarco;85;;Inter;Italy|Carlos Augusto;81;CB;Inter;Brazil|Angeliño;80;;Roma;Spain|Nuno Tavares;79;;Lazio;Portugal|Mathías Olivera;79;CB;Napoli;Uruguay|Andrea Cambiaso;81;RB;Juventus;Italy|Leonardo Spinazzola;79;;Napoli;Italy
FRA|Nuno Mendes;88;;Paris Saint-Germain;Portugal
GER|Alejandro Grimaldo;85;;Bayer Leverkusen;Spain|Alphonso Davies;83;;Bayern Munich;Canada
KSA|Theo Hernández;83;;Al Hilal;France
ICO|Paolo Maldini;94;CB;Milan;Italy|Roberto Carlos;91;;Real Madrid;Brazil|Ashley Cole;88;;Chelsea;England|Marcelo;88;;Real Madrid;Brazil|Patrice Evra;86;;Manchester United;France|Andreas Brehme;90;;Inter;Germany|Gianluca Zambrotta;87;RB;Juventus;Italy|Bixente Lizarazu;87;;Bayern Munich;France`,
CM: `ENG|Rodri;90;;Manchester City;Spain|Declan Rice;88;;Arsenal;England|Martin Ødegaard;87;;Arsenal;Norway|Bruno Fernandes;87;;Manchester United;Portugal|Cole Palmer;87;RW;Chelsea;England|Moisés Caicedo;87;;Chelsea;Ecuador|Enzo Fernández;84;;Chelsea;Argentina|Florian Wirtz;87;LW;Liverpool;Germany|Alexis Mac Allister;86;;Liverpool;Argentina|Ryan Gravenberch;85;;Liverpool;Netherlands|Dominik Szoboszlai;85;RB;Liverpool;Hungary|Bruno Guimarães;85;;Newcastle;Brazil|Sandro Tonali;85;;Newcastle;Italy|Phil Foden;85;LW;Manchester City;England|Martín Zubimendi;84;;Arsenal;Spain
ESP|Pedri;89;;Barcelona;Spain|Frenkie de Jong;87;;Barcelona;Netherlands|Gavi;82;;Barcelona;Spain|Dani Olmo;84;;Barcelona;Spain|Jude Bellingham;89;;Real Madrid;England|Federico Valverde;89;RB;Real Madrid;Uruguay|Aurélien Tchouaméni;86;CB;Real Madrid;France|Eduardo Camavinga;83;LB;Real Madrid;France|Arda Güler;83;RW;Real Madrid;Türkiye|Koke;82;;Atlético Madrid;Spain|Pablo Barrios;83;;Atlético Madrid;Spain|Isco;84;;Real Betis;Spain|Oihan Sancet;83;;Athletic Club;Spain
ITA|Nicolò Barella;86;;Inter;Italy|Hakan Çalhanoğlu;85;;Inter;Türkiye|Luka Modrić;85;;Milan;Croatia|Adrien Rabiot;83;;Milan;France|Scott McTominay;86;;Napoli;Scotland|Kevin De Bruyne;86;;Napoli;Belgium|Stanislav Lobotka;84;;Napoli;Slovakia|Manuel Locatelli;82;;Juventus;Italy|Paulo Dybala;84;ST;Roma;Argentina|Manu Koné;82;;Roma;France|Éderson;83;;Atalanta;Brazil|Henrikh Mkhitaryan;82;;Inter;Armenia
FRA|Vitinha;89;;Paris Saint-Germain;Portugal|João Neves;87;;Paris Saint-Germain;Portugal
GER|Joshua Kimmich;89;RB;Bayern Munich;Germany|Jamal Musiala;88;LW;Bayern Munich;Germany
KSA|Rúben Neves;84;;Al Hilal;Portugal|Sergej Milinković-Savić;84;;Al Hilal;Serbia
USA|Rodrigo De Paul;82;;Inter Miami;Argentina
ICO|Zinedine Zidane;95;;Real Madrid;France|Andrés Iniesta;91;LW;Barcelona;Spain|Xavi;91;;Barcelona;Spain|Andrea Pirlo;90;;Milan;Italy|Ruud Gullit;92;ST;Milan;Netherlands|Lothar Matthäus;92;CB;Bayern Munich;Germany|Kaká;90;;Milan;Brazil|Steven Gerrard;89;;Liverpool;England|Frank Lampard;89;;Chelsea;England|Paul Scholes;88;;Manchester United;England|Patrick Vieira;89;;Arsenal;France|Frank Rijkaard;90;CB;Milan;Netherlands|Michael Ballack;88;;Bayern Munich;Germany|Roy Keane;87;;Manchester United;Ireland|Toni Kroos;90;;Real Madrid;Germany|Clarence Seedorf;88;;Milan;Netherlands|Juan Román Riquelme;88;;Boca Juniors;Argentina`,
RW: `ENG|Mohamed Salah;90;;Liverpool;Egypt|Bukayo Saka;88;;Arsenal;England|Bryan Mbeumo;84;ST;Manchester United;Cameroon|Amad Diallo;81;;Manchester United;Ivory Coast|Noni Madueke;80;LW;Arsenal;England|Estêvão;80;;Chelsea;Brazil|Mohammed Kudus;82;;Tottenham;Ghana|Jarrod Bowen;83;ST;West Ham;England|Savinho;80;LW;Manchester City;Brazil
ESP|Lamine Yamal;90;;Barcelona;Spain|Raphinha;89;LW;Barcelona;Brazil|Rodrygo;84;LW;Real Madrid;Brazil|Franco Mastantuono;78;;Real Madrid;Argentina|Giuliano Simeone;80;;Atlético Madrid;Argentina|Antony;81;;Real Betis;Brazil|Takefusa Kubo;81;;Real Sociedad;Japan|Iñaki Williams;83;ST;Athletic Club;Ghana
ITA|Matteo Politano;82;;Napoli;Italy|Francisco Conceição;80;;Juventus;Portugal|Matías Soulé;80;;Roma;Argentina|Riccardo Orsolini;81;;Bologna;Italy|Christian Pulisic;84;LW;Milan;United States|David Neres;80;LW;Napoli;Brazil
FRA|Désiré Doué;86;LW;Paris Saint-Germain;France
GER|Michael Olise;88;;Bayern Munich;France
KSA|Riyad Mahrez;83;;Al Ahli;Algeria
USA|Lionel Messi;87;ST;Inter Miami;Argentina
ICO|Garrincha;93;;Botafogo;Brazil|Luís Figo;90;LW;Real Madrid;Portugal|David Beckham;89;CM;Manchester United;England|Arjen Robben;89;;Bayern Munich;Netherlands|George Best;92;LW;Manchester United;Northern Ireland|Jairzinho;92;;Botafogo;Brazil|Gareth Bale;88;LW;Real Madrid;Wales`,
LW: `ENG|Jérémy Doku;84;RW;Manchester City;Belgium|Gabriel Martinelli;82;;Arsenal;Brazil|Leandro Trossard;82;ST;Arsenal;Belgium|Cody Gakpo;84;ST;Liverpool;Netherlands|Matheus Cunha;83;ST;Manchester United;Brazil|Pedro Neto;82;RW;Chelsea;Portugal|Anthony Gordon;82;ST;Newcastle;England|Kaoru Mitoma;81;;Brighton;Japan|Alejandro Garnacho;79;;Chelsea;Argentina
ESP|Vinícius Júnior;89;ST;Real Madrid;Brazil|Marcus Rashford;83;ST;Barcelona;England|Nico Williams;86;;Athletic Club;Spain|Álex Baena;84;CM;Atlético Madrid;Spain|Alberto Moleiro;81;CM;Villarreal;Spain|Ademola Lookman;84;ST;Atlético Madrid;Nigeria
ITA|Rafael Leão;85;ST;Milan;Portugal|Kenan Yıldız;84;CM;Juventus;Türkiye|Mattia Zaccagni;82;;Lazio;Italy|Stephan El Shaarawy;78;;Roma;Italy|Noa Lang;78;;Napoli;Netherlands|Armand Laurienté;78;;Sassuolo;France
FRA|Khvicha Kvaratskhelia;88;;Paris Saint-Germain;Georgia|Bradley Barcola;84;;Paris Saint-Germain;France
GER|Luis Díaz;86;;Bayern Munich;Colombia
USA|Son Heung-min;84;ST;LAFC;South Korea
KSA|Sadio Mané;83;;Al Nassr;Senegal
ICO|Ronaldinho;92;CM;Barcelona;Brazil|Rivaldo;91;ST;Barcelona;Brazil|Pavel Nedvěd;89;CM;Juventus;Czechia|Franck Ribéry;88;;Bayern Munich;France|Ryan Giggs;88;;Manchester United;Wales|Eden Hazard;89;;Chelsea;Belgium|Robert Pirès;87;;Arsenal;France|Hristo Stoichkov;90;ST;Barcelona;Bulgaria`,
ST: `ENG|Erling Haaland;91;;Manchester City;Norway|Alexander Isak;87;;Liverpool;Sweden|Viktor Gyökeres;85;;Arsenal;Sweden|Hugo Ekitiké;84;LW;Liverpool;France|João Pedro;83;;Chelsea;Brazil|Ollie Watkins;83;;Aston Villa;England|Benjamin Šeško;80;;Manchester United;Slovenia|Nick Woltemade;81;;Newcastle;Germany|Omar Marmoush;84;LW;Manchester City;Egypt|Kai Havertz;82;CM;Arsenal;Germany
ESP|Kylian Mbappé;91;LW;Real Madrid;France|Robert Lewandowski;87;;Barcelona;Poland|Ferran Torres;83;LW;Barcelona;Spain|Julián Alvarez;87;;Atlético Madrid;Argentina|Antoine Griezmann;84;CM;Atlético Madrid;France|Alexander Sørloth;84;;Atlético Madrid;Norway|Mikel Oyarzabal;84;LW;Real Sociedad;Spain|Vedat Muriqi;81;;Mallorca;Kosovo|Ayoze Pérez;82;;Villarreal;Spain
ITA|Lautaro Martínez;88;;Inter;Argentina|Marcus Thuram;85;;Inter;France|Romelu Lukaku;83;;Napoli;Belgium|Rasmus Højlund;80;;Napoli;Denmark|Dušan Vlahović;82;;Juventus;Serbia|Jonathan David;82;;Juventus;Canada|Moise Kean;84;;Fiorentina;Italy|Artem Dovbyk;80;;Roma;Ukraine
FRA|Ousmane Dembélé;90;RW;Paris Saint-Germain;France
GER|Harry Kane;89;;Bayern Munich;England|Serhou Guirassy;86;;Borussia Dortmund;Guinea
KSA|Cristiano Ronaldo;85;LW;Al Nassr;Portugal|Karim Benzema;85;;Al Ittihad;France|Ivan Toney;82;;Al Ahli;England|Aymen Hussein;75;;Al Karma;Iraq
ICO|Pelé;95;CM;Santos;Brazil|Ronaldo Nazário;94;;Real Madrid;Brazil|Johan Cruyff;94;LW;Barcelona;Netherlands|Diego Maradona;95;CM;Napoli;Argentina|Thierry Henry;91;LW;Arsenal;France|Marco van Basten;92;;Milan;Netherlands|Eusébio;93;;Benfica;Portugal|Ferenc Puskás;93;;Real Madrid;Hungary|Gerd Müller;92;;Bayern Munich;Germany|Alessandro Del Piero;90;;Juventus;Italy|Raúl;90;;Real Madrid;Spain|Didier Drogba;88;;Chelsea;Ivory Coast|Samuel Eto'o;89;;Barcelona;Cameroon|Andriy Shevchenko;89;;Milan;Ukraine|Wayne Rooney;88;;Manchester United;England|Zlatan Ibrahimović;89;;Milan;Sweden|Gabriel Batistuta;89;;Fiorentina;Argentina|Dennis Bergkamp;89;;Arsenal;Netherlands|Younis Mahmoud;80;;Al Gharafa;Iraq`,
};
const FIX = { 'Aymen Hussein': 'Iraq Stars League' };
let out = 'id,name,overall,positions,club,league,nation\n', n = 0;
for (const [position, block] of Object.entries(DATA)) for (const line of block.split('\n')) {
  const [code, ...players] = line.split('|');
  for (const p of players) {
    const [name, rating, extra, club, nation] = p.split(';');
    if (!LEAGUES[code] || !nation) throw Error('Bad entry: ' + p);
    out += [++n, name, rating, `"${[position, extra].filter(Boolean).join(',')}"`, club, FIX[name] || LEAGUES[code], nation].join(',') + '\n';
  }
}
writeFileSync(new URL('players.csv', import.meta.url), out);
