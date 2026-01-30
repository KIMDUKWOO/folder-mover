import "./style.css";

const state = {
  srcHandle: null,
  tgtHandle: null,
  shouldCancel: false,
};

function supportsFSAPI() {
  return typeof window.showDirectoryPicker === "function";
}

function $(sel) {
  return document.querySelector(sel);
}

function render() {
  const app = $("#app");
  app.innerHTML = `
    <div class="container">
      <div class="header">
        <div>
          <h1>파일 → 동일한 이름의 sub 폴더로 이동/복사</h1>
          <p class="sub">
            브라우저의 <b>File System Access API</b>로 로컬에서만 작동합니다. 파일은 서버에 업로드되지 않습니다.<br/>
            권장 브라우저: <b>Chrome / Edge</b>
          </p>
        </div>
        <div class="pill">
          <span>지원 여부:</span>
          <b>${supportsFSAPI() ? "✅ 지원됨" : "❌ 미지원"}</b>
        </div>
      </div>

      ${
        supportsFSAPI()
          ? ""
          : `
            <div class="warn card">
              현재 브라우저는 폴더 선택 API를 지원하지 않습니다. <b>Chrome/Edge</b>에서 실행해 주세요.
            </div>
          `
      }

      <div class="grid">
        <div class="card">
          <div class="row">
            <button id="pickSrc" ${supportsFSAPI() ? "" : "disabled"}>① 1번 폴더 선택 (파일들이 들어있는 폴더)</button>
            <span class="pill" id="srcLabel">${state.srcHandle?.name ?? "(미선택)"}</span>
          </div>
          <div style="height:10px"></div>
          <div class="row">
            <button id="pickTgt" class="ghost" ${supportsFSAPI() ? "" : "disabled"}>② 2번 폴더 선택 (하위 sub 폴더들이 있는 루트)</button>
            <span class="pill" id="tgtLabel">${state.tgtHandle?.name ?? "(미선택)"}</span>
          </div>
        </div>

        <div class="card">
          <div class="row" style="justify-content:space-between">
            <label>작업 옵션</label>
            <span class="small">권장: 먼저 <b>시뮬레이션(dry run)</b>으로 확인</span>
          </div>
          <hr />

          <div class="row">
            <label>매칭 방식</label>
            <select id="matchMode">
              <option value="basename">파일명(확장자 제외) === subfolder 이름</option>
              <option value="fullname">파일 전체 이름(확장자 포함) === subfolder 이름</option>
            </select>
          </div>

          <div style="height:10px"></div>

          <div class="row">
            <label>동작</label>
            <label class="small"><input type="radio" name="action" value="move" checked /> 이동(원본 삭제)</label>
            <label class="small"><input type="radio" name="action" value="copy" /> 복사(원본 보존)</label>
          </div>

          <div style="height:10px"></div>

          <div class="row">
            <label>충돌 처리</label>
            <select id="conflictMode">
              <option value="overwrite">덮어쓰기</option>
              <option value="rename">이름 변경 (뒤에 (1), (2) ...)</option>
              <option value="skip">건너뛰기</option>
            </select>
          </div>

          <div style="height:14px"></div>

          <div class="row">
            <button id="start" ${supportsFSAPI() ? "" : "disabled"}>시작</button>
            <button id="dry" class="ghost" ${supportsFSAPI() ? "" : "disabled"}>시뮬레이션 (dry run)</button>
            <button id="cancel" class="danger" ${supportsFSAPI() ? "" : "disabled"}>취소</button>
          </div>

          <div class="small" style="margin-top:10px">
            팁: 배포된 페이지에서 변경이 안 보이면 <kbd>Ctrl</kbd> + <kbd>F5</kbd>로 강력 새로고침.
          </div>
        </div>

        <div class="card">
          <div class="row" style="justify-content:space-between">
            <label>로그</label>
            <button id="clearLog" class="ghost">로그 지우기</button>
          </div>
          <div style="height:10px"></div>
          <pre id="log" class="log" aria-live="polite"></pre>
          <div class="small" style="margin-top:10px">
            참고: 파일이 많으면 시간이 걸릴 수 있어요. 중간에 멈추려면 “취소”를 누르세요.
          </div>
        </div>
      </div>
    </div>
  `;

  bindEvents();
}

function log(...args) {
  const el = $("#log");
  const msg = args
    .map((a) => (typeof a === "string" ? a : JSON.stringify(a)))
    .join(" ");
  el.textContent += msg + "\n";
  el.scrollTop = el.scrollHeight;
  console.log(...args);
}

function resetLog() {
  const el = $("#log");
  el.textContent = "";
}

function bindEvents() {
  $("#pickSrc")?.addEventListener("click", pickSourceDir);
  $("#pickTgt")?.addEventListener("click", pickTargetDir);

  $("#cancel")?.addEventListener("click", () => {
    state.shouldCancel = true;
    log("[취소 요청] 다음 가능한 지점에서 중단합니다...");
  });

  $("#clearLog")?.addEventListener("click", resetLog);

  $("#dry")?.addEventListener("click", () => run(true));
  $("#start")?.addEventListener("click", () => run(false));
}

async function pickSourceDir() {
  if (!supportsFSAPI()) return alert("이 브라우저는 폴더 선택 API를 지원하지 않습니다. Chrome/Edge를 사용하세요.");
  try {
    state.srcHandle = await window.showDirectoryPicker();
    log("[SOURCE] 선택됨:", state.srcHandle.name);
    render();
  } catch {
    log("소스 폴더 선택 취소");
  }
}

async function pickTargetDir() {
  if (!supportsFSAPI()) return alert("이 브라우저는 폴더 선택 API를 지원하지 않습니다. Chrome/Edge를 사용하세요.");
  try {
    state.tgtHandle = await window.showDirectoryPicker();
    log("[TARGET] 선택됨:", state.tgtHandle.name);
    render();
  } catch {
    log("타겟 폴더 선택 취소");
  }
}

async function run(dry) {
  if (!state.srcHandle) return alert("먼저 1번 폴더(소스)를 선택하세요.");
  if (!state.tgtHandle) return alert("먼저 2번 폴더(타겟 루트)를 선택하세요.");

  state.shouldCancel = false;

  const matchMode = $("#matchMode").value; // basename | fullname
  const action = document.querySelector('input[name=action]:checked').value; // move|copy
  const conflictMode = $("#conflictMode").value; // overwrite|rename|skip

  log("=== 작업 시작 ===");
  log("매칭:", matchMode, "| 액션:", action, "| 충돌:", conflictMode, "| dry run:", dry);

  // 1) 타겟 루트의 sub 폴더 목록
  const tgtSubfolders = new Map();
  for await (const [name, handle] of state.tgtHandle.entries()) {
    if (handle.kind === "directory") tgtSubfolders.set(name, handle);
  }
  log("[타겟 서브폴더 수]", tgtSubfolders.size);

  // 2) 소스 폴더 직속 파일 순회
  let total = 0,
    done = 0,
    skipped = 0,
    errors = 0;

  for await (const [name, handle] of state.srcHandle.entries()) {
    if (state.shouldCancel) break;
    if (handle.kind !== "file") continue;

    total++;
    const fileName = name;
    const baseName = fileName.replace(/\.[^/.]+$/, "");
    const key = matchMode === "basename" ? baseName : fileName;

    const targetDirHandle = tgtSubfolders.get(key);
    if (!targetDirHandle) {
      log(`[건너뜀] 해당 이름의 sub 폴더 없음: ${key}`);
      skipped++;
      continue;
    }

    try {
      const srcFile = await handle.getFile();

      // 목적 파일명은 원래 파일명 유지
      let destName = fileName;

      // 존재 여부 확인
      let exists = false;
      try {
        await targetDirHandle.getFileHandle(destName, { create: false });
        exists = true;
      } catch {
        exists = false;
      }

      if (exists) {
        if (conflictMode === "skip") {
          log(`[충돌-건너뜀] ${destName} already exists in ${key}`);
          skipped++;
          continue;
        }

        if (conflictMode === "overwrite") {
          log(`[충돌-덮어쓰기] ${destName} -> ${key}`);
          if (!dry) {
            const destFH = await targetDirHandle.getFileHandle(destName, { create: true });
            await writeFile(destFH, srcFile);
            if (action === "move") await tryRemoveEntry(state.srcHandle, fileName);
          }
          done++;
          continue;
        }

        if (conflictMode === "rename") {
          destName = await findAvailableName(targetDirHandle, fileName);
          log(`[충돌-이름변경] ${fileName} -> ${destName} in ${key}`);
          if (!dry) {
            const destFH = await targetDirHandle.getFileHandle(destName, { create: true });
            await writeFile(destFH, srcFile);
            if (action === "move") await tryRemoveEntry(state.srcHandle, fileName);
          }
          done++;
          continue;
        }
      } else {
        log(`[${action === "move" ? "이동" : "복사"}] ${fileName} -> ${key}/${destName}`);
        if (!dry) {
          const destFH = await targetDirHandle.getFileHandle(destName, { create: true });
          await writeFile(destFH, srcFile);
          if (action === "move") await tryRemoveEntry(state.srcHandle, fileName);
        }
        done++;
      }
    } catch (err) {
      errors++;
      log("[오류]", fileName, err?.message || err);
    }
  }

  log("--- 완료 ---");
  log("총 파일:", total, "| 처리됨:", done, "| 건너뜀:", skipped, "| 오류:", errors);
  if (state.shouldCancel) log("작업이 취소되었습니다.");
}

async function findAvailableName(dirHandle, fileName) {
  const m = fileName.match(/^(.*?)(\.[^.]*)?$/);
  const base = m[1];
  const ext = m[2] || "";
  let idx = 1;

  while (true) {
    const candidate = `${base}(${idx})${ext}`;
    try {
      await dirHandle.getFileHandle(candidate, { create: false });
      idx++;
    } catch {
      return candidate;
    }
  }
}

async function writeFile(destFileHandle, file) {
  const writable = await destFileHandle.createWritable();
  try {
    // 대부분 구현에서 Blob/File을 바로 write 가능
    await writable.write(file);
  } catch {
    // fallback
    const ab = await file.arrayBuffer();
    await writable.write(ab);
  }
  await writable.close();
}

async function tryRemoveEntry(dirHandle, name) {
  // removeEntry는 Chromium에서 지원되는 편이지만, 정책/권한에 따라 실패할 수 있음
  try {
    if (typeof dirHandle.removeEntry === "function") {
      await dirHandle.removeEntry(name);
      log("[원본 삭제됨]", name);
    } else {
      log("[주의] removeEntry 미지원: 원본을 수동 삭제해야 합니다 ->", name);
    }
  } catch (e) {
    log("[삭제 실패]", name, e?.message || e);
  }
}

// start
render();
