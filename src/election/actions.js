// 科學會選舉的讀寫。kv 是資料庫的薄薄一層：正式站用 kvFire.js（Firestore），預覽用 kvDemo.js（記在記憶體的假資料），
// 兩邊跑同一份流程；tests/election.test.js 也用這份程式去撞 firestore.rules。
// me：{ uid, email, acct（@ 前面那段）, name, cls }
const EMPTY_VICE = { viceOk: false, viceName: '', viceCls: '', vicePhoto: '' }

export function makeActions(kv, eid, getMe) {
  const root = `elections/${eid}`
  const at = (p) => `${root}/${p}`
  const now = kv.now
  // 科學會做的每一步都跟紀錄同一批寫入，規則會對
  const log = (what) => {
    const me = getMe()
    const id = kv.id()
    return [{ log: id }, ['set', at(`log/${id}`), { what: what.slice(0, 200), who: me.email, by: me.uid, at: now() }]]
  }
  const by = () => ({ by: getMe().uid, at: now() })

  const api = {
    // ---------- 大家 ----------
    election: () => kv.get(root),
    async published(e) {
      const [brief, list, result] = await Promise.all([
        e.briefOut ? kv.get(at('docs/brief')) : null,
        e.listOut ? kv.list(at('list')) : [],
        e.resultOut ? kv.get(at('docs/result')) : null
      ])
      return { brief, list: list.sort((a, b) => a.no - b.no), result }
    },

    // ---------- 登記參選 ----------
    async mine() {
      const { acct } = getMe()
      const [pair, seat, invites] = await Promise.all([kv.get(at(`pairs/${acct}`)), kv.get(at(`seats/${acct}`)), kv.list(at('pairs'), ['vice', acct])])
      return { pair, seat, invites }
    },
    /** 正總幹候選人登記或修改。old 是目前存的那一份（沒有就是第一次） */
    savePair(old, { name, cls, photo, vice, platform }) {
      const { acct } = getMe()
      const d = { name: name.trim(), cls, photo, vice, platform: platform.trim(), status: 'new', updatedAt: now() }
      if (!old) return kv.commit([['set', at(`pairs/${acct}`), { ...d, ...EMPTY_VICE, note: '', no: 0, createdAt: now() }]])
      const swap = old.vice !== vice
      const ops = [['update', at(`pairs/${acct}`), swap ? { ...d, ...EMPTY_VICE } : d]]
      if (swap && old.viceOk) ops.push(['delete', at(`seats/${old.vice}`)])
      return kv.commit(ops)
    },
    withdraw(pair) {
      const ops = [['delete', at(`pairs/${pair.id}`)]]
      if (pair.viceOk) ops.push(['delete', at(`seats/${pair.vice}`)])
      return kv.commit(ops)
    },
    /** 副總幹候選人同意（或改自己的名字、照片） */
    accept(pair, { name, cls, photo }) {
      const { acct } = getMe()
      const ops = [['update', at(`pairs/${pair.id}`), { viceOk: true, viceName: name.trim(), viceCls: cls, vicePhoto: photo, status: 'new', updatedAt: now() }]]
      if (!pair.viceOk) ops.push(['set', at(`seats/${acct}`), { pair: pair.id, at: now() }])
      return kv.commit(ops)
    },
    decline(pair) {
      const ops = [['update', at(`pairs/${pair.id}`), { vice: '', ...EMPTY_VICE, status: 'new', updatedAt: now() }]]
      if (pair.viceOk) ops.push(['delete', at(`seats/${getMe().acct}`)])
      return kv.commit(ops)
    },

    // ---------- 班長回報 ----------
    async myReport() {
      const r = await kv.get(at(`reporters/${getMe().acct}`))
      if (!r?.cls) return { cls: '', report: null }
      return { cls: r.cls, report: await kv.get(at(`reports/${r.cls}`)) }
    },
    async sendReport(cls, old, { size, cast, invalid, votes, note }, photos) {
      const me = getMe()
      const ver = (old?.ver ?? 0) + 1
      for (const [i, data] of photos.entries()) await kv.commit([['set', at(`reports/${cls}/shots/${ver}-${i}`), { data }]])
      const count = { size, cast, invalid, votes, shots: photos.length, note: note.trim(), by: me.uid, acct: me.acct, at: now(), ver }
      const head = { ...count, status: 'sent', reply: '' }
      // 整份蓋掉：上一版的核准資訊（okBy 等）不留在新的版本上
      await kv.commit([['set', at(`reports/${cls}/history/${ver}`), count], ['set', at(`reports/${cls}`), head]])
    },
    shots: (cls, ver, n) => Promise.all(Array.from({ length: n }, (_, i) => kv.get(at(`reports/${cls}/shots/${ver}-${i}`)).then((d) => d?.data ?? ''))),
    history: (cls) => kv.list(at(`reports/${cls}/history`)).then((l) => l.sort((a, b) => b.ver - a.ver)),

    // ---------- 科學會後台 ----------
    async office() {
      const e = await kv.get(root)
      if (!e) return { e: null, brief: null, pairs: [], reporters: [], reports: [], list: [], result: null, log: [] }
      const [brief, pairs, reporters, reports, list, result, logs] = await Promise.all([
        kv.get(at('docs/brief')), kv.list(at('pairs')), kv.list(at('reporters')), kv.list(at('reports')), kv.list(at('list')), kv.get(at('docs/result')), kv.list(at('log'))
      ])
      return {
        e, brief, reporters, reports, result,
        pairs: pairs.sort((a, b) => a.createdAt - b.createdAt),
        list: list.sort((a, b) => a.no - b.no),
        log: logs.sort((a, b) => b.at - a.at)
      }
    },
    /** form 是完整的設定（含 pairs、yesno、briefOut、listOut、resultOut） */
    saveElection(isNew, form) {
      const [ref, entry] = log(isNew ? '建立選舉' : '改日期和設定')
      return kv.commit([entry, ['set', root, { ...form, ...by(), ...ref }]])
    },
    saveBrief(e, { text, link }, out) {
      const [ref, entry] = log(out === e.briefOut ? (out ? '改已公布的簡章' : '存簡章草稿') : out ? '公布選舉簡章' : '收回選舉簡章')
      const ops = [entry, ['set', at('docs/brief'), { text: text.trim(), link: link.trim(), ...by(), ...ref }]]
      if (out !== e.briefOut) ops.push(['update', root, { briefOut: out, ...by(), ...ref }])
      return kv.commit(ops)
    },
    review(pair, status, note = '') {
      const word = { ok: '審核通過', fix: '請補件', out: '退掉', new: '改回待審' }[status]
      const [ref, entry] = log(`${word}：${pair.name}、${pair.viceName || pair.vice || '沒有搭檔'}${note ? `（${note}）` : ''}`)
      return kv.commit([entry, ['update', at(`pairs/${pair.id}`), { status, note: note.trim(), checkedBy: getMe().uid, checkedAt: now(), ...ref }]])
    },
    /** 公布候選人：pairs 照號次排好 */
    publishList(e, pairs, yesno, oldList = []) {
      const [ref, entry] = log(`公布候選人：${pairs.map((p, i) => `${i + 1} 號 ${p.name}、${p.viceName}`).join('；')}`)
      const ops = [entry]
      pairs.forEach((p, i) => {
        ops.push(['set', at(`list/${i + 1}`), {
          no: i + 1,
          lead: { name: p.name, cls: p.cls, photo: p.photo },
          vice: { name: p.viceName, cls: p.viceCls, photo: p.vicePhoto },
          platform: p.platform
        }])
        ops.push(['update', at(`pairs/${p.id}`), { status: 'ok', note: p.note, no: i + 1, checkedBy: getMe().uid, checkedAt: now(), ...ref }])
      })
      for (const l of oldList) if (l.no > pairs.length) ops.push(['delete', at(`list/${l.no}`)])
      ops.push(['update', root, { pairs: pairs.length, yesno: yesno && pairs.length === 1, listOut: true, ...by(), ...ref }])
      return kv.commit(ops)
    },
    unpublishList() {
      const [ref, entry] = log('收回候選人名單')
      return kv.commit([entry, ['update', root, { listOut: false, ...by(), ...ref }]])
    },
    setReporter(cls, acct, oldAcct = '') {
      const [ref, entry] = log(`${acct || '沒有人'} 負責回報 ${cls}`)
      const ops = [entry]
      if (oldAcct && oldAcct !== acct) ops.push(['set', at(`reporters/${oldAcct}`), { cls: '', ...by(), ...ref }])
      if (acct) ops.push(['set', at(`reporters/${acct}`), { cls, ...by(), ...ref }])
      return kv.commit(ops)
    },
    checkReport(report, ok, reply = '') {
      const [ref, entry] = log(`${ok ? '核准' : '退回'} ${report.id} 第 ${report.ver} 次回報：${report.votes.join('／')}，廢票 ${report.invalid}${reply ? `（${reply}）` : ''}`)
      return kv.commit([entry, ['update', at(`reports/${report.id}`), { status: ok ? 'ok' : 'back', reply: reply.trim(), okBy: getMe().uid, okAt: now(), okVer: report.ver, ...ref }]])
    },
    publishResult(e, reports, elected, note) {
      const classes = Object.fromEntries(e.classes.map((c) => {
        const { size, cast, invalid, votes } = reports.find((r) => r.id === c)
        return [c, { size, cast, invalid, votes }]
      }))
      const [ref, entry] = log(`公布開票結果：${elected ? (e.yesno ? '當選' : `${elected} 號當選`) : '沒有寫當選'}`)
      return kv.commit([entry, ['set', at('docs/result'), { classes, elected, note: note.trim(), ...by() }], ['update', root, { resultOut: true, ...by(), ...ref }]])
    },
    unpublishResult() {
      const [ref, entry] = log('收回開票結果')
      return kv.commit([entry, ['update', root, { resultOut: false, ...by(), ...ref }]])
    },
    /** 選完清資料：登記資料、黑板照片、候選人照片都刪掉；留姓名、政見、票數和紀錄 */
    async cleanup() {
      const o = await api.office()
      const ops = []
      for (const r of o.reports) for (let v = 1; v <= r.ver; v++) for (let i = 0; i < 3; i++) ops.push(['delete', at(`reports/${r.id}/shots/${v}-${i}`)])
      for (const p of o.pairs) {
        ops.push(['delete', at(`pairs/${p.id}`)])
        if (p.vice) ops.push(['delete', at(`seats/${p.vice}`)])
      }
      for (const r of o.reporters) ops.push(['delete', at(`reporters/${r.id}`)])
      for (const l of o.list) {
        if (l.lead.photo || l.vice.photo) ops.push(['update', at(`list/${l.no}`), { lead: { ...l.lead, photo: '' }, vice: { ...l.vice, photo: '' } }])
      }
      // 一筆一筆來：規則每一批能查的文件有上限
      for (const op of ops) await kv.commit([op])
      await kv.commit([log('刪掉登記資料和照片')[1]])
    }
  }
  return api
}
