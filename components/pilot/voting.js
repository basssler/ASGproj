import { escapeHtml as h } from '../../lib/html.js';

const choices = ['Yes','No','Abstain','Present'];
const structureSignature = data => JSON.stringify({sessions:data.sessions.map(v=>[v.id,v.version,v.myBallot?.version,v.canVote,v.chairChoices]),attendance:data.attendance?.map(a=>[a.meeting_id,a.version])});
const officer = (context) => ['Chair of Senate','Pro Tempore'].includes(context?.user?.role);
const field = (name,label,value='',type='text') => `<label class="form-field"><span class="field-label">${h(label)}</span><input class="input" name="${h(name)}" type="${type}" value="${h(value)}" required ${type==='number'?'min="0" max="3600"':''}></label>`;
const form = (action,label,session,body='') => `<form class="form-grid" data-command="${action}" data-vote-id="${h(session.id)}" data-version="${session.version}" data-request-id="${crypto.randomUUID()}">${body}<div class="form-actions"><button class="primary-button" type="submit">${label}</button><p role="status" data-form-message></p></div></form>`;
const ballotChoices = (available,current) => `<fieldset class="form-field-wide"><legend>Your vote</legend>${available.map(choice=>`<label class="check-field"><input type="radio" name="choice" value="${choice}" ${choice===current?'checked':''} required> ${choice}</label>`).join('')}</fieldset>`;
function rollCall(rows) {
  return `<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Senator</th><th scope="col">Constituency</th><th scope="col">Committee</th><th scope="col">Vote</th></tr></thead><tbody>${(rows||[]).map(r=>`<tr><td>${h(r.name)}</td><td>${h(r.constituency)}</td><td>${h(r.committee)}</td><td>${h(r.choice)}</td></tr>`).join('')}</tbody></table></div>`;
}
const totals = r => `<p><strong>${h(r.result)}</strong> · ${h(r.yes)} Yes · ${h(r.no)} No · ${h(r.abstain)} Abstain · ${h(r.present)} Present</p>`;
function sessionCard(v,context) {
  let body = `<section class="card pilot-card" data-session="${h(v.id)}" data-session-version="${v.version}"><h2>${h(v.title)}</h2><p class="pilot-prose">${h(v.motion)}</p><p data-live-status>${h(v.status)} · ${v.submittedCount} ballots submitted · Quorum required: ${v.quorumRequired??'Not opened'}</p><p>Recorded attendance at opening: ${v.attendanceCount??'Not opened'} / ${v.rollCount??'—'}</p><p data-vote-timer data-opened="${h(v.openedAt||'')}" data-seconds="${v.timerSeconds}"></p>`;
  if (context) {
    body += `<p><a href="#/public/voting/${h(v.id)}" target="_blank" rel="noopener">Open public vote display</a></p>`;
    if (v.status === 'Pending' && officer(context)) body += form('open','Open vote',v,field('timerSeconds','Advisory timer (seconds)',120,'number'));
    if (v.myBallot) body += `<p role="status">Saved ballot: <strong>${h(v.myBallot.choice)}</strong> · ${h(new Date(v.myBallot.savedAt).toLocaleTimeString())}</p>`;
    if (v.canVote) body += form('ballot',v.myBallot?'Save changed vote':'Submit vote',v,`<input type="hidden" name="expectedBallotVersion" value="${v.myBallot?.version||0}">${ballotChoices(choices,v.myBallot?.choice)}<p class="field-help">Your ballot is recorded only after the server confirms it. You may change it until ordinary ballots lock.</p>`);
    if (v.status === 'Open' && officer(context)) body += form('begin-close','Lock ordinary ballots',v,'<p>Locking ends ordinary vote changes. Resolve any eligible Chair tie ballot before final close.</p>');
    if (v.status === 'Closing') {
      body += '<p class="empty-state">Ordinary ballots are locked. The officers are completing closure.</p>';
      if (v.chairChoices?.length) body += form('chair-ballot','Record restricted Chair ballot',v,`<input type="hidden" name="expectedBallotVersion" value="0">${ballotChoices(v.chairChoices)}${field('reason','Reason for causing or breaking the tie')}`);
      if (officer(context)) body += form('close','Close vote and lock results',v,field('reason','Record the Chair tie decision, waiver, or that no exception applies'));
    }
    if (v.review) {
      body += `<h3>Locked result for officer review</h3>${totals(v.review)}${rollCall(v.reviewRollCall)}`;
      if (context.user.role==='Chair of Senate' && v.resultRevision!==v.publishedRevision) body += form('publish','Certify and publish this result',v,'<p>Confirm the motion, locked roll call, quorum, and result. This publishes this revision to the public record.</p>');
      if (context.user.role==='Admin') body += form('correct','Record ballot correction',v,`<label class="form-field"><span class="field-label">Existing ballot</span><select class="select" name="profileId" data-correction-profile required><option value="">Select…</option>${v.reviewRollCall.filter(r=>r.version>0).map(r=>`<option value="${h(r.profileId)}" data-ballot-version="${r.version}">${h(r.name)} · ${h(r.choice)}</option>`).join('')}</select></label><input type="hidden" name="expectedBallotVersion" value="">${ballotChoices(choices)}${field('reason','Correction reason')}<p>Original history is retained. A correction requires Chair recertification; previously published revisions remain visible.</p>`);
    }
  }
  if (v.status==='Closed' && !v.publications?.length) body += '<p class="empty-state">Vote closed. Awaiting Chair certification and publication.</p>';
  if (v.publishedRevision && v.resultRevision>v.publishedRevision) body += '<p class="empty-state">A correction is awaiting certification. The published record below is the previous certified revision.</p>';
  for (const publication of v.publications||[]) body += `<details ${publication.revision===v.publishedRevision?'open':''}><summary>Certified public record · revision ${publication.revision}</summary><p>Published ${h(new Date(publication.publishedAt).toLocaleString())} · Certified by ${h(publication.record.certifiedBy)}</p>${totals(publication.record)}${rollCall(publication.record.rollCall)}</details>`;
  return body+'</section>';
}
export function renderVoting(data,context,selectedId) {
  const list = selectedId ? data.sessions.filter(v=>v.id===selectedId) : data.sessions;
  let html = '<div class="page-header"><p class="eyebrow">ASG Senate</p><h1 class="page-title">Senate voting</h1><p class="page-copy">Ordinary legislative roll calls. Totals and roll call are public only after Chair certification.</p></div><p role="status" data-vote-connection>Connected · checking for updates</p><button class="secondary-button" data-retry type="button">Refresh voting records</button>' + `<div data-voting-content data-render-signature="${h(structureSignature(data))}">`;
  if (officer(context) && !selectedId) {
    const roll = (context.users||[]).filter(u=>u.is_active && u.voting_eligible && !['Chair of Senate','Admin'].includes(u.role));
    for (const meeting of (context.meetings||[]).filter(m=>m.status==='Scheduled')) {
      const attendance = data.attendance?.find(a=>a.meeting_id===meeting.id);
      html += `<section class="card pilot-card"><h2>Roll call · ${h(meeting.title)}</h2><form class="form-grid" data-command="attendance" data-version="${attendance?.version||0}" data-request-id="${crypto.randomUUID()}"><input type="hidden" name="meetingId" value="${h(meeting.id)}"><p>Check senators present. The current official voting roll contains ${roll.length} senators.</p>${roll.map(u=>`<label class="check-field"><input type="checkbox" name="presentProfileIds" value="${h(u.senator_profile_id)}" ${attendance?.present_profile_ids.includes(u.senator_profile_id)?'checked':''}>${h(u.display_name)}</label>`).join('')}<div class="form-actions"><button class="primary-button" type="submit">Save officer roll call</button><p data-form-message role="status"></p></div></form></section>`;
    }
  }
  html += list.length ? list.map(v=>sessionCard(v,context)).join('') : '<p class="empty-state">No vote sessions are available.</p>';
  return html+'</div>';
}

export function startVotePolling(root,client,{publicMode,context,selectedId,bind,busy}) {
  let stopped=false, timer, delay=3000, lastSignature=root.querySelector('[data-voting-content]')?.dataset.renderSignature;
  const status = text => { const el=root.querySelector('[data-vote-connection]'); if(el) el.textContent=text; };
  function timers() {
    root.querySelectorAll('[data-vote-timer]').forEach(el=>{
      if(!el.dataset.opened || !Number(el.dataset.seconds)) { el.textContent='No advisory timer'; return; }
      const remaining=Math.max(0,Number(el.dataset.seconds)-Math.floor((Date.now()-Date.parse(el.dataset.opened))/1000));
      el.textContent=`Advisory timer: ${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')} · Officers close voting manually`;
    });
  }
  const clock=setInterval(timers,1000); timers();
  async function poll() {
    try {
      const data=await client.request(publicMode?'/api/public/voting':'/api/voting',{authenticated:!publicMode});
      if(stopped) return;
      delay=3000; status(`Connected · checked ${new Date().toLocaleTimeString()}`);
      // Never replace a form while someone is editing it. Stale actions fail closed.
      for(const v of data.sessions) {
        const card=root.querySelector(`[data-session="${v.id}"]`);
        const live=card?.querySelector('[data-live-status]');
        if(live) live.textContent=`${v.status} · ${v.submittedCount} ballots submitted · Quorum required: ${v.quorumRequired??'Not opened'}`;
        if(card && Number(card.dataset.sessionVersion)!==v.version) {
          card.querySelectorAll('button[type="submit"]').forEach(b=>{b.disabled=true;});
          if(live) live.textContent+=' · State changed; refresh before acting.';
        }
      }
      const signature=structureSignature(data);
      if(!busy() && !root.querySelector('form[data-dirty]') && !root.querySelector('form')?.contains(document.activeElement) && !document.activeElement?.closest?.('form') && signature!==lastSignature) {
        const wrapper=document.createElement('div'); wrapper.innerHTML=renderVoting(data,context,selectedId);
        root.querySelector('[data-voting-content]')?.replaceWith(wrapper.querySelector('[data-voting-content]'));
        bind(true); lastSignature=signature; timers();
      }
    } catch(error) { if(stopped)return; delay=Math.min(delay*2,30000); status(`Connection unavailable · ${error.message} Ballots are never queued offline.`); }
    if(!stopped) timer=setTimeout(poll,delay);
  }
  timer=setTimeout(poll,delay);
  return ()=>{stopped=true;clearTimeout(timer);clearInterval(clock);};
}
