let best = 0
const db = new Promise<IDBDatabase>((resolve, reject) => {
  const req = indexedDB.open('rally-data', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('scores')
  req.onsuccess = () => resolve(req.result)
  req.onerror = req.onblocked = () => reject()
})
export async function read() {
  try {
    const d = await db
    const n = await new Promise<number>((resolve, reject) => {
      const req = d.transaction('scores').objectStore('scores').get('best')
      req.onsuccess = () => resolve(req.result || 0)
      req.onerror = () => reject()
    })
    best = Math.max(n, best)
  } catch {
    try {
      best = Math.max(best, Number(localStorage.getItem('best')) || 0)
    } catch {}
  }
  return best
}
export function record(score: number) {
  if (score <= best) return best
  best = score
  db.then((d) => {
    const s = d.transaction('scores', 'readwrite').objectStore('scores')
    const req = s.get('best')
    req.onsuccess = () => s.put(Math.max(best, req.result || 0), 'best')
  }).catch(() => {
    try {
      localStorage.setItem('best', String(best))
    } catch {}
  })
  return best
}
