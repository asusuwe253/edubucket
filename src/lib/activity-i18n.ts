// Menerjemahkan pesan aktivitas yang tersimpan (berbahasa Indonesia) saat tampil dalam mode English.
export function activityText(message: string, lang: string): string {
  if (lang !== "en") return message;
  const s = message.trim().replace(/ oleh Anonim\.$/, " oleh Anonymous.");
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^(\d+) file diunggah ke (.+) oleh (.+)\.$/)))
    return `${m[1]} file${m[1] === "1" ? "" : "s"} uploaded to ${m[2]} by ${m[3]}.`;
  if ((m = s.match(/^File "(.+)" dihapus dari (.+) oleh (.+)\.$/)))
    return `File "${m[1]}" deleted from ${m[2]} by ${m[3]}.`;
  if ((m = s.match(/^File "(.+)" dipulihkan ke (.+) oleh (.+)\.$/)))
    return `File "${m[1]}" restored to ${m[2]} by ${m[3]}.`;
  if ((m = s.match(/^File "(.+)" dihapus permanen dari tempat sampah oleh (.+)\.$/)))
    return `File "${m[1]}" permanently deleted from trash by ${m[2]}.`;
  if ((m = s.match(/^File "(.+)" dipindah dari (.+) ke (.+) oleh (.+)\.$/)))
    return `File "${m[1]}" moved from ${m[2]} to ${m[3]} by ${m[4]}.`;
  if ((m = s.match(/^File "(.+)" diunduh oleh (.+)\.$/)))
    return `File "${m[1]}" downloaded by ${m[2]}.`;
  if ((m = s.match(/^(\d+) file (?:berhasil )?dipindahkan ke (.+) oleh (.+)\.$/)))
    return `${m[1]} files moved to ${m[2]} by ${m[3]}.`;
  if ((m = s.match(/^File "(.+)" ditambahkan oleh (.+)\.$/)))
    return `File "${m[1]}" added by ${m[2]}.`;
  return s;
}
