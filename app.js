// SeatFlow Premium - Core Application Logic

// --- State Variables ---
let students = [];
let settings = {
  cols: 6,
  rows: 5,
  genderMode: 'none', // 'none' | 'alternate' | 'split-half'
  fixedSeats: [],    // [{ studentId: '...', seatIndex: 0 }]
  splitPairs: []     // [{ studentIdA: '...', studentIdB: '...' }]
};

let seatingAssignment = []; // Array of student objects or null (size: cols * rows)
let revealState = [];       // Array of booleans (size: cols * rows)
let currentTab = 'dashboard';
let drawMode = 'instant';   // 'instant' | 'conditional' | 'roulette' | 'flip'

// Roulette Animation State
let rouletteAnimation = null;
let unrevealedStudents = [];
let targetWinnerStudent = null;

// Demo Students Data
const demoStudents = [
  { id: 'stud-1', name: '강민준', gender: 'M' },
  { id: 'stud-2', name: '김서준', gender: 'M' },
  { id: 'stud-3', name: '도윤', gender: 'M' },
  { id: 'stud-4', name: '예준', gender: 'M' },
  { id: 'stud-5', name: '시우', gender: 'M' },
  { id: 'stud-6', name: '하준', gender: 'M' },
  { id: 'stud-7', name: '주원', gender: 'M' },
  { id: 'stud-8', name: '지호', gender: 'M' },
  { id: 'stud-9', name: '지후', gender: 'M' },
  { id: 'stud-10', name: '준우', gender: 'M' },
  { id: 'stud-11', name: '건우', gender: 'M' },
  { id: 'stud-12', name: '유준', gender: 'M' },
  { id: 'stud-13', name: '서윤', gender: 'F' },
  { id: 'stud-14', name: '서연', gender: 'F' },
  { id: 'stud-15', name: '지우', gender: 'F' },
  { id: 'stud-16', name: '하은', gender: 'F' },
  { id: 'stud-17', name: '하윤', gender: 'F' },
  { id: 'stud-18', name: '민서', gender: 'F' },
  { id: 'stud-19', name: '지유', gender: 'F' },
  { id: 'stud-20', name: '윤서', gender: 'F' },
  { id: 'stud-21', name: '채원', gender: 'F' },
  { id: 'stud-22', name: '수아', gender: 'F' },
  { id: 'stud-23', name: '지원', gender: 'F' },
  { id: 'stud-24', name: '지아', gender: 'F' }
];

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

function initApp() {
  loadData();
  setupNav();
  setupStudentManager();
  setupSettingsPanel();
  setupDashboardControls();
  updateStats();
  renderGrid();
  updateHeaderDate();
}

// Update Date in Header
function updateHeaderDate() {
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  document.getElementById('current-date').textContent = new Date().toLocaleDateString('ko-KR', options);
}

// --- Data Loading & Storage ---
function loadData() {
  // Load students
  const savedStudents = localStorage.getItem('seatflow_students');
  if (savedStudents) {
    students = JSON.parse(savedStudents);
  } else {
    students = [...demoStudents];
    saveStudents();
  }

  // Load settings
  const savedSettings = localStorage.getItem('seatflow_settings');
  if (savedSettings) {
    settings = JSON.parse(savedSettings);
  } else {
    // Default settings
    saveSettings();
  }

  // Load seating assignment if exists
  const savedAssignment = localStorage.getItem('seatflow_assignment');
  const savedRevealState = localStorage.getItem('seatflow_reveal_state');
  const savedDrawMode = localStorage.getItem('seatflow_draw_mode');
  
  if (savedAssignment && savedRevealState) {
    seatingAssignment = JSON.parse(savedAssignment);
    revealState = JSON.parse(savedRevealState);
    if (savedDrawMode) {
      drawMode = savedDrawMode;
      document.getElementById('select-draw-mode').value = drawMode;
    }
  } else {
    // Initialize empty grid assignment
    resetSeatingGridState();
  }
}

function saveStudents() {
  localStorage.setItem('seatflow_students', JSON.stringify(students));
}

function saveSettings() {
  localStorage.setItem('seatflow_settings', JSON.stringify(settings));
}

function saveAssignment() {
  localStorage.setItem('seatflow_assignment', JSON.stringify(seatingAssignment));
  localStorage.setItem('seatflow_reveal_state', JSON.stringify(revealState));
  localStorage.setItem('seatflow_draw_mode', drawMode);
}

function resetSeatingGridState() {
  const size = settings.cols * settings.rows;
  seatingAssignment = Array(size).fill(null);
  revealState = Array(size).fill(false);
  saveAssignment();
}

// --- Navigation Swapping ---
function setupNav() {
  const links = {
    dashboard: document.getElementById('nav-dashboard'),
    students: document.getElementById('nav-students'),
    settings: document.getElementById('nav-settings')
  };

  const panels = {
    dashboard: document.getElementById('panel-dashboard'),
    students: document.getElementById('panel-students'),
    settings: document.getElementById('panel-settings')
  };

  const mainTitle = document.getElementById('main-panel-title');

  Object.keys(links).forEach(tab => {
    links[tab].addEventListener('click', () => {
      // Set active links
      Object.values(links).forEach(l => l.classList.remove('active'));
      links[tab].classList.add('active');

      // Set active panels
      Object.values(panels).forEach(p => p.classList.remove('active'));
      panels[tab].classList.add('active');

      currentTab = tab;
      
      // Update Title
      if (tab === 'dashboard') {
        mainTitle.textContent = '스마트 자리 배치판';
        renderGrid();
      } else if (tab === 'students') {
        mainTitle.textContent = '학급 학생 명단 관리';
        renderStudentTable();
      } else if (tab === 'settings') {
        mainTitle.textContent = '배치 조건 및 제약 설정';
        renderSettingsDropdowns();
        renderSettingsLists();
      }
    });
  });
}

// --- Dashboard Controls & Shuffling ---
function setupDashboardControls() {
  const btnStartDraw = document.getElementById('btn-start-draw');
  const btnResetBoard = document.getElementById('btn-reset-board');
  const btnRevealAll = document.getElementById('btn-reveal-all');
  const selectDrawMode = document.getElementById('select-draw-mode');
  const btnExportImage = document.getElementById('btn-export-image');

  // Sync mode badge
  const updateModeBadge = () => {
    drawMode = selectDrawMode.value;
    const badge = document.getElementById('badge-current-mode');
    btnRevealAll.style.display = 'none';

    if (drawMode === 'instant') {
      badge.textContent = '완전 랜덤 모드';
    } else if (drawMode === 'conditional') {
      badge.textContent = '제약조건 모드';
    } else if (drawMode === 'roulette') {
      badge.textContent = '실시간 룰렛 모드';
    } else if (drawMode === 'flip') {
      badge.textContent = '제비 뽑기 모드';
      btnRevealAll.style.display = 'inline-flex';
    }
    saveAssignment();
  };

  selectDrawMode.addEventListener('change', updateModeBadge);
  updateModeBadge();

  btnStartDraw.addEventListener('click', () => {
    if (students.length === 0) {
      alert('등록된 학생이 없습니다. 학생 관리 탭에서 학생을 추가해 주세요.');
      return;
    }

    const totalSeats = settings.cols * settings.rows;
    if (totalSeats < students.length) {
      alert(`자리가 부족합니다! 현재 학생 수: ${students.length}명, 설정된 자리 수: ${totalSeats}칸.\n배치 설정 탭에서 가로/세로 칸 수를 늘려주세요.`);
      return;
    }

    if (drawMode === 'roulette') {
      openRouletteModal();
    } else {
      executeSeatingShuffle();
    }
  });

  btnResetBoard.addEventListener('click', () => {
    if (confirm('현재 배치를 초기화하고 모든 자리를 비우시겠습니까?')) {
      resetSeatingGridState();
      renderGrid();
      updateStats();
    }
  });

  btnRevealAll.addEventListener('click', () => {
    if (drawMode === 'flip') {
      revealAllCardsAnimated();
    }
  });

  btnExportImage.addEventListener('click', () => {
    window.print();
  });
}

// Core Seating Placement Solver
function executeSeatingShuffle() {
  const success = solveSeatingGrid();
  if (!success) {
    alert('⚠️ 제약 조건을 모두 만족하는 자리 배치를 찾지 못했습니다.\n일부 조건(짝 금지 또는 자리 고정)을 완화하여 다시 시도해 주세요.\n(최대한 가까운 배치 결과를 출력합니다.)');
  }

  // Animation trigger based on drawMode
  if (drawMode === 'instant' || drawMode === 'conditional') {
    revealState.fill(true);
    saveAssignment();
    renderGridAnimated();
  } else if (drawMode === 'flip') {
    revealState.fill(false);
    saveAssignment();
    renderGrid();
  }
  updateStats();
}

// Constraint Satisfaction Solver with Reshuffling/Heuristic Swaps
function solveSeatingGrid() {
  const totalSeats = settings.cols * settings.rows;
  let grid = Array(totalSeats).fill(null);

  // 1. Fixed seats pre-placement
  const fixedStudentIds = new Set();
  settings.fixedSeats.forEach(fix => {
    const student = students.find(s => s.id === fix.studentId);
    if (student && fix.seatIndex < totalSeats) {
      grid[fix.seatIndex] = student;
      fixedStudentIds.add(student.id);
    }
  });

  // 2. Identify remaining students to place
  const remainingStudents = students.filter(s => !fixedStudentIds.has(s.id));
  
  // Helper to check if student placement violates separated pairs (splitPairs)
  const isSeparationViolated = (tempGrid, idx, student) => {
    const r = Math.floor(idx / settings.cols);
    const c = idx % settings.cols;
    
    // Neighbors offset (Left, Right, Up, Down)
    const neighbors = [];
    if (c > 0) neighbors.push(idx - 1); // Left
    if (c < settings.cols - 1) neighbors.push(idx + 1); // Right
    if (r > 0) neighbors.push(idx - settings.cols); // Up
    if (r < settings.rows - 1) neighbors.push(idx + settings.cols); // Down

    for (let nIdx of neighbors) {
      const neighbor = tempGrid[nIdx];
      if (neighbor) {
        // Check if (student, neighbor) is in splitPairs
        const violated = settings.splitPairs.some(pair => 
          (pair.studentIdA === student.id && pair.studentIdB === neighbor.id) ||
          (pair.studentIdA === neighbor.id && pair.studentIdB === student.id)
        );
        if (violated) return true;
      }
    }
    return false;
  };

  // 3. Build Gender-patterned slots if mode is alternating or split-half
  let attempts = 0;
  const maxAttempts = 400;
  let bestGrid = null;
  let minViolations = Infinity;

  while (attempts < maxAttempts) {
    let currentGrid = [...grid];
    let pool = [...remainingStudents];
    shuffleArray(pool);

    // Filter student pools by gender
    let boys = pool.filter(s => s.gender === 'M');
    let girls = pool.filter(s => s.gender === 'F');
    let neutrals = pool.filter(s => s.gender === 'N');

    let success = true;

    // Fill seats
    for (let i = 0; i < totalSeats; i++) {
      if (currentGrid[i] !== null) continue; // Skip fixed seats

      const row = Math.floor(i / settings.cols);
      const col = i % settings.cols;

      let preferredGender = null;
      if (settings.genderMode === 'alternate') {
        // Alternate based on checkerboard or seat index parity
        preferredGender = (row + col) % 2 === 0 ? 'M' : 'F';
      } else if (settings.genderMode === 'split-half') {
        // Left half boys, right half girls
        preferredGender = col < (settings.cols / 2) ? 'M' : 'F';
      }

      let selectedStudent = null;

      if (preferredGender === 'M') {
        if (boys.length > 0) selectedStudent = boys.shift();
        else if (neutrals.length > 0) selectedStudent = neutrals.shift();
        else if (girls.length > 0) selectedStudent = girls.shift();
      } else if (preferredGender === 'F') {
        if (girls.length > 0) selectedStudent = girls.shift();
        else if (neutrals.length > 0) selectedStudent = neutrals.shift();
        else if (boys.length > 0) selectedStudent = boys.shift();
      } else {
        // No gender preference
        if (pool.length > 0) selectedStudent = pool.shift();
      }

      if (selectedStudent) {
        currentGrid[i] = selectedStudent;
      }
    }

    // Now currentGrid has all students placed. Let's optimize separation constraints using heuristic swaps.
    let localSwaps = 0;
    let localViolations = countSeparationViolations(currentGrid);
    
    while (localViolations > 0 && localSwaps < 100) {
      // Find a violating seat
      let violatingIndices = [];
      for (let i = 0; i < totalSeats; i++) {
        if (currentGrid[i] && !isFixedSeatIndex(i) && isSeparationViolated(currentGrid, i, currentGrid[i])) {
          violatingIndices.push(i);
        }
      }

      if (violatingIndices.length === 0) break;

      // Pick a random violating index
      const swapSrc = violatingIndices[Math.floor(Math.random() * violatingIndices.length)];
      
      // Pick a random swap destination (must not be fixed seat)
      const nonFixedIndices = [];
      for (let i = 0; i < totalSeats; i++) {
        if (!isFixedSeatIndex(i) && i !== swapSrc) {
          nonFixedIndices.push(i);
        }
      }

      if (nonFixedIndices.length === 0) break;
      const swapDst = nonFixedIndices[Math.floor(Math.random() * nonFixedIndices.length)];

      // Swap students
      const temp = currentGrid[swapSrc];
      currentGrid[swapSrc] = currentGrid[swapDst];
      currentGrid[swapDst] = temp;

      localViolations = countSeparationViolations(currentGrid);
      localSwaps++;
    }

    // Record best arrangement so far
    if (localViolations < minViolations) {
      minViolations = localViolations;
      bestGrid = [...currentGrid];
    }

    if (localViolations === 0) {
      seatingAssignment = currentGrid;
      saveAssignment();
      return true; // Found perfect arrangement
    }

    attempts++;
  }

  // If no perfect match found, use the best candidate grid
  seatingAssignment = bestGrid;
  saveAssignment();
  return minViolations === 0;
}

function countSeparationViolations(tempGrid) {
  let violations = 0;
  const totalSeats = settings.cols * settings.rows;
  
  for (let i = 0; i < totalSeats; i++) {
    const student = tempGrid[i];
    if (!student) continue;

    const r = Math.floor(i / settings.cols);
    const c = i % settings.cols;

    // Check right and down to avoid double-counting
    const checks = [];
    if (c < settings.cols - 1) checks.push(i + 1); // Right
    if (r < settings.rows - 1) checks.push(i + settings.cols); // Down

    for (let neighborIdx of checks) {
      const neighbor = tempGrid[neighborIdx];
      if (neighbor) {
        const isViolated = settings.splitPairs.some(pair => 
          (pair.studentIdA === student.id && pair.studentIdB === neighbor.id) ||
          (pair.studentIdA === neighbor.id && pair.studentIdB === student.id)
        );
        if (isViolated) {
          violations++;
        }
      }
    }
  }
  return violations;
}

function isFixedSeatIndex(index) {
  return settings.fixedSeats.some(fix => fix.seatIndex === index);
}

// --- Render Grid UI ---
function renderGrid() {
  const gridEl = document.getElementById('seating-grid');
  gridEl.innerHTML = '';
  gridEl.style.setProperty('--grid-cols', settings.cols);

  const totalSeats = settings.cols * settings.rows;

  for (let i = 0; i < totalSeats; i++) {
    const student = seatingAssignment[i];
    const card = document.createElement('div');
    card.className = 'seat-card';
    
    // Apply classes for fixed status
    if (isFixedSeatIndex(i)) {
      card.classList.add('fixed');
    }

    // Apply gender styles for styling
    if (student) {
      if (student.gender === 'M') card.classList.add('gender-boy');
      else if (student.gender === 'F') card.classList.add('gender-girl');
      else card.classList.add('gender-neutral');
    }

    // Check if slot is disabled (student size < seat size and this is an empty outer seat)
    // For visual excellence, let's keep all slots active unless explicitly set
    const isRevealed = revealState[i];
    if (isRevealed) {
      card.classList.add('revealed');
    }

    const cardInner = document.createElement('div');
    cardInner.className = 'seat-card-inner';

    // Front (hidden card / placeholder)
    const cardFront = document.createElement('div');
    cardFront.className = 'seat-card-front';
    cardFront.innerHTML = `
      <span class="seat-card-index">${i + 1}</span>
      <i class="fa-solid fa-thumbtack seat-pin-icon"></i>
      <i class="fa-solid fa-question" style="font-size: 1.25rem; opacity:0.15;"></i>
    `;

    // Back (revealed student name)
    const cardBack = document.createElement('div');
    cardBack.className = 'seat-card-back';
    
    if (student) {
      cardBack.innerHTML = `
        <span class="seat-card-index">${i + 1}</span>
        <i class="fa-solid fa-thumbtack seat-pin-icon"></i>
        <div class="seat-student-num">${students.findIndex(s => s.id === student.id) + 1}번</div>
        <div class="seat-student-name">${escapeHTML(student.name)}</div>
      `;
    } else {
      cardBack.innerHTML = `
        <span class="seat-card-index">${i + 1}</span>
        <div style="font-size: 0.8rem; color:var(--text-dark);">빈 자리</div>
      `;
    }

    cardInner.appendChild(cardFront);
    cardInner.appendChild(cardBack);
    card.appendChild(cardInner);

    // Click event for card flipping mode
    card.addEventListener('click', () => {
      if (drawMode === 'flip' && !revealState[i]) {
        revealState[i] = true;
        card.classList.add('revealed', 'just-revealed');
        saveAssignment();
        updateStats();
        setTimeout(() => {
          card.classList.remove('just-revealed');
        }, 1000);
      }
    });

    gridEl.appendChild(card);
  }
}

// Fade-in grid card delay animation
function renderGridAnimated() {
  renderGrid();
  const cards = document.querySelectorAll('.seat-card');
  cards.forEach((card, index) => {
    card.classList.remove('revealed');
    setTimeout(() => {
      card.classList.add('revealed', 'just-revealed');
      revealState[index] = true;
      saveAssignment();
      updateStats();
      setTimeout(() => {
        card.classList.remove('just-revealed');
      }, 1000);
    }, index * 40);
  });
}

function revealAllCardsAnimated() {
  const cards = document.querySelectorAll('.seat-card');
  cards.forEach((card, index) => {
    if (!revealState[index]) {
      setTimeout(() => {
        card.classList.add('revealed', 'just-revealed');
        revealState[index] = true;
        saveAssignment();
        updateStats();
        setTimeout(() => {
          card.classList.remove('just-revealed');
        }, 1000);
      }, index * 50);
    }
  });
}

// --- Dashboard Stats Summary ---
function updateStats() {
  const totalStudents = students.length;
  const boys = students.filter(s => s.gender === 'M').length;
  const girls = students.filter(s => s.gender === 'F').length;

  document.getElementById('stat-total-students').textContent = totalStudents;
  document.getElementById('stat-boys').textContent = boys;
  document.getElementById('stat-girls').textContent = girls;

  // Compute placed students count
  const placedCount = seatingAssignment.filter((s, idx) => s !== null && revealState[idx]).length;
  document.getElementById('stat-placed').textContent = `${placedCount} / ${totalStudents}`;
}

// --- Student Management Panel Logics ---
function setupStudentManager() {
  const formSingle = document.getElementById('form-single-student');
  const inputName = document.getElementById('input-student-name');
  const textareaBulk = document.getElementById('textarea-bulk-names');
  const btnBulkAdd = document.getElementById('btn-bulk-add');
  const btnClearAll = document.getElementById('btn-clear-students');
  const btnCancelEdit = document.getElementById('btn-cancel-edit');
  const inputEditId = document.getElementById('input-edit-id');

  // Single Gender Selectors
  let selectedSingleGender = 'N';
  const singleGenderBtns = {
    N: document.getElementById('single-gender-n'),
    M: document.getElementById('single-gender-m'),
    F: document.getElementById('single-gender-f')
  };

  Object.keys(singleGenderBtns).forEach(g => {
    singleGenderBtns[g].addEventListener('click', () => {
      Object.values(singleGenderBtns).forEach(b => b.classList.remove('active'));
      singleGenderBtns[g].classList.add('active');
      selectedSingleGender = g;
    });
  });

  // Bulk Gender Selectors
  let selectedBulkGender = 'N';
  const bulkGenderBtns = {
    N: document.getElementById('bulk-gender-n'),
    M: document.getElementById('bulk-gender-m'),
    F: document.getElementById('bulk-gender-f')
  };

  Object.keys(bulkGenderBtns).forEach(g => {
    bulkGenderBtns[g].addEventListener('click', () => {
      Object.values(bulkGenderBtns).forEach(b => b.classList.remove('active'));
      bulkGenderBtns[g].classList.add('active');
      selectedBulkGender = g;
    });
  });

  // Form submit for Single Student Add/Edit
  formSingle.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = inputName.value.trim();
    if (!name) return;

    const editId = inputEditId.value;

    if (editId) {
      // Edit
      const idx = students.findIndex(s => s.id === editId);
      if (idx !== -1) {
        students[idx].name = name;
        students[idx].gender = selectedSingleGender;
      }
      inputEditId.value = '';
      btnCancelEdit.style.display = 'none';
      document.getElementById('btn-submit-student').innerHTML = '<i class="fa-solid fa-user-check"></i> 저장';
    } else {
      // Add new
      const newStudent = {
        id: 'stud-' + Date.now() + Math.floor(Math.random()*100),
        name: name,
        gender: selectedSingleGender
      };
      students.push(newStudent);
    }

    saveStudents();
    formSingle.reset();
    singleGenderBtns.N.click(); // Reset gender choice
    
    renderStudentTable();
    updateStats();
  });

  // Bulk Add Names
  btnBulkAdd.addEventListener('click', () => {
    const rawText = textareaBulk.value.trim();
    if (!rawText) {
      alert('등록할 이름을 입력해 주세요.');
      return;
    }

    // Split by commas or newlines
    const names = rawText.split(/[\n,]+/).map(n => n.trim()).filter(n => n.length > 0);
    
    names.forEach(name => {
      const newStudent = {
        id: 'stud-' + Date.now() + Math.floor(Math.random()*1000),
        name: name,
        gender: selectedBulkGender
      };
      students.push(newStudent);
    });

    saveStudents();
    textareaBulk.value = '';
    renderStudentTable();
    updateStats();
  });

  btnCancelEdit.addEventListener('click', () => {
    inputEditId.value = '';
    formSingle.reset();
    singleGenderBtns.N.click();
    btnCancelEdit.style.display = 'none';
    document.getElementById('btn-submit-student').innerHTML = '<i class="fa-solid fa-user-check"></i> 저장';
  });

  // Clear All Students
  btnClearAll.addEventListener('click', () => {
    if (confirm('⚠️ 모든 학생 정보와 설정된 배치 규칙(자리 고정, 분리 규칙 등)이 영구 삭제됩니다. 진행하시겠습니까?')) {
      students = [];
      settings.fixedSeats = [];
      settings.splitPairs = [];
      saveStudents();
      saveSettings();
      resetSeatingGridState();
      
      renderStudentTable();
      updateStats();
      renderGrid();
    }
  });
}

function renderStudentTable() {
  const tbody = document.getElementById('student-table-body');
  tbody.innerHTML = '';

  if (students.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--text-dark); padding: 2rem;">등록된 학생이 없습니다.</td></tr>`;
    return;
  }

  students.forEach((student, index) => {
    const tr = document.createElement('tr');
    
    let genderLabel = '구분없음';
    let genderClass = 'bg-neutral';
    if (student.gender === 'M') {
      genderLabel = '남성';
      genderClass = 'bg-boy';
    } else if (student.gender === 'F') {
      genderLabel = '여성';
      genderClass = 'bg-girl';
    }

    tr.innerHTML = `
      <td>${index + 1}</td>
      <td style="font-weight: 600;">${escapeHTML(student.name)}</td>
      <td><span class="badge-gender ${genderClass}">${genderLabel}</span></td>
      <td style="text-align:right;">
        <div class="row-actions" style="justify-content: flex-end;">
          <button class="row-btn" onclick="editStudent('${student.id}')"><i class="fa-solid fa-pen"></i></button>
          <button class="row-btn row-btn-delete" onclick="deleteStudent('${student.id}')"><i class="fa-solid fa-trash-can"></i></button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// Expose Edit & Delete student to window scope for HTML onclick
window.editStudent = function(id) {
  const student = students.find(s => s.id === id);
  if (!student) return;

  document.getElementById('input-edit-id').value = student.id;
  document.getElementById('input-student-name').value = student.name;
  
  // Set gender btn active
  document.getElementById(`single-gender-${student.gender.toLowerCase()}`).click();
  
  document.getElementById('btn-cancel-edit').style.display = 'inline-flex';
  document.getElementById('btn-submit-student').innerHTML = '<i class="fa-solid fa-user-check"></i> 수정 완료';
  document.getElementById('input-student-name').focus();
};

window.deleteStudent = function(id) {
  if (confirm('이 학생을 삭제하시겠습니까? 관련 제약 조건도 함께 지워집니다.')) {
    students = students.filter(s => s.id !== id);
    // Cleanup fixed seats & split pairs for deleted student
    settings.fixedSeats = settings.fixedSeats.filter(fix => fix.studentId !== id);
    settings.splitPairs = settings.splitPairs.filter(pair => pair.studentIdA !== id && pair.studentIdB !== id);
    
    // Also remove from current active assignment
    const assignIdx = seatingAssignment.findIndex(s => s && s.id === id);
    if (assignIdx !== -1) {
      seatingAssignment[assignIdx] = null;
    }
    
    saveStudents();
    saveSettings();
    saveAssignment();

    renderStudentTable();
    updateStats();
  }
};

// --- Settings Panel Logic ---
function setupSettingsPanel() {
  const inputCols = document.getElementById('input-cols');
  const inputRows = document.getElementById('input-rows');
  const selectGender = document.getElementById('select-gender-mode');
  
  const btnAddFix = document.getElementById('btn-add-fix-seat');
  const btnAddSplit = document.getElementById('btn-add-split-pair');

  // Load current dimensions
  inputCols.value = settings.cols;
  inputRows.value = settings.rows;
  selectGender.value = settings.genderMode;

  // Event listners for inputs
  inputCols.addEventListener('change', () => {
    const val = parseInt(inputCols.value);
    if (val >= 1 && val <= 12) {
      settings.cols = val;
      saveSettings();
      resetSeatingGridState();
    }
  });

  inputRows.addEventListener('change', () => {
    const val = parseInt(inputRows.value);
    if (val >= 1 && val <= 12) {
      settings.rows = val;
      saveSettings();
      resetSeatingGridState();
    }
  });

  selectGender.addEventListener('change', () => {
    settings.genderMode = selectGender.value;
    saveSettings();
  });

  // Adding Fix seat constraint
  btnAddFix.addEventListener('click', () => {
    const studentId = document.getElementById('select-fix-student').value;
    const seatNum = parseInt(document.getElementById('input-fix-seat-num').value);
    
    if (!studentId) {
      alert('고정할 학생을 선택해 주세요.');
      return;
    }

    const totalSeats = settings.cols * settings.rows;
    if (seatNum < 1 || seatNum > totalSeats) {
      alert(`올바른 자리 번호를 지정해 주세요 (1 ~ ${totalSeats}).`);
      return;
    }

    // Check if student or seat index already fixed
    const seatIndex = seatNum - 1;
    const isStudentFixed = settings.fixedSeats.some(f => f.studentId === studentId);
    const isSeatTaken = settings.fixedSeats.some(f => f.seatIndex === seatIndex);

    if (isStudentFixed) {
      alert('이 학생은 이미 다른 자리에 고정되어 있습니다.');
      return;
    }
    if (isSeatTaken) {
      alert('지정한 자리에는 이미 다른 학생이 고정되어 있습니다.');
      return;
    }

    settings.fixedSeats.push({ studentId, seatIndex });
    saveSettings();
    renderSettingsLists();
  });

  // Adding Split Pair constraint
  btnAddSplit.addEventListener('click', () => {
    const studA = document.getElementById('select-split-student-a').value;
    const studB = document.getElementById('select-split-student-b').value;

    if (!studA || !studB) {
      alert('두 명의 학생을 선택해 주세요.');
      return;
    }
    if (studA === studB) {
      alert('동일한 학생을 선택할 수 없습니다.');
      return;
    }

    // Check if pair already exists
    const pairExists = settings.splitPairs.some(pair => 
      (pair.studentIdA === studA && pair.studentIdB === studB) ||
      (pair.studentIdA === studB && pair.studentIdB === studA)
    );

    if (pairExists) {
      alert('이미 등록된 분리 규칙입니다.');
      return;
    }

    settings.splitPairs.push({ studentIdA: studA, studentIdB: studB });
    saveSettings();
    renderSettingsLists();
  });
}

function renderSettingsDropdowns() {
  const selectFixStudent = document.getElementById('select-fix-student');
  const selectSplitA = document.getElementById('select-split-student-a');
  const selectSplitB = document.getElementById('select-split-student-b');

  // Clear options
  selectFixStudent.innerHTML = '<option value="">선택하세요...</option>';
  selectSplitA.innerHTML = '<option value="">선택하세요...</option>';
  selectSplitB.innerHTML = '<option value="">선택하세요...</option>';

  students.forEach(s => {
    const opt = `<option value="${s.id}">${escapeHTML(s.name)}</option>`;
    selectFixStudent.insertAdjacentHTML('beforeend', opt);
    selectSplitA.insertAdjacentHTML('beforeend', opt);
    selectSplitB.insertAdjacentHTML('beforeend', opt);
  });
}

function renderSettingsLists() {
  const fixListEl = document.getElementById('fixed-seats-list');
  const splitListEl = document.getElementById('split-pairs-list');

  fixListEl.innerHTML = '';
  splitListEl.innerHTML = '';

  // Render Fixed Seats
  if (settings.fixedSeats.length === 0) {
    fixListEl.innerHTML = '<div style="font-size:0.8rem; color:var(--text-dark); text-align:center; padding:1rem;">고정 목록 없음</div>';
  } else {
    settings.fixedSeats.forEach((fix, index) => {
      const student = students.find(s => s.id === fix.studentId);
      if (student) {
        const item = document.createElement('div');
        item.className = 'setting-item';
        item.innerHTML = `
          <span><strong>${escapeHTML(student.name)}</strong> ➔ ${fix.seatIndex + 1}번 자리</span>
          <button onclick="deleteFixedSeatConstraint(${index})"><i class="fa-solid fa-xmark"></i> 삭제</button>
        `;
        fixListEl.appendChild(item);
      }
    });
  }

  // Render Split Pairs
  if (settings.splitPairs.length === 0) {
    splitListEl.innerHTML = '<div style="font-size:0.8rem; color:var(--text-dark); text-align:center; padding:1rem;">분리 목록 없음</div>';
  } else {
    settings.splitPairs.forEach((pair, index) => {
      const studA = students.find(s => s.id === pair.studentIdA);
      const studB = students.find(s => s.id === pair.studentIdB);
      if (studA && studB) {
        const item = document.createElement('div');
        item.className = 'setting-item';
        item.innerHTML = `
          <span><strong>${escapeHTML(studA.name)}</strong> ⬌ <strong>${escapeHTML(studB.name)}</strong></span>
          <button onclick="deleteSplitPairConstraint(${index})"><i class="fa-solid fa-xmark"></i> 삭제</button>
        `;
        splitListEl.appendChild(item);
      }
    });
  }
}

window.deleteFixedSeatConstraint = function(index) {
  settings.fixedSeats.splice(index, 1);
  saveSettings();
  renderSettingsLists();
};

window.deleteSplitPairConstraint = function(index) {
  settings.splitPairs.splice(index, 1);
  saveSettings();
  renderSettingsLists();
};

// --- Roulette Wheel Modals & Canvas Animations ---
const rouletteModal = document.getElementById('roulette-modal');
const btnCloseRoulette = document.getElementById('btn-close-roulette');
const btnSpinWheel = document.getElementById('btn-spin-wheel');
const rouletteWinnerText = document.getElementById('roulette-winner-text');
const canvas = document.getElementById('roulette-canvas');
const ctx = canvas.getContext('2d');

let isSpinning = false;
let startAngle = 0;
let spinTimeout = null;

function openRouletteModal() {
  // Check if we need to run solver first
  // In Roulette mode, we run solver if the grid is empty.
  // We place students in the slots, but we keep revealState = false, except for fixed seats!
  // Wait, let's look at who is already revealed.
  // Any student that is not revealed on the current grid is eligible for roulette.
  
  const totalSeats = settings.cols * settings.rows;
  
  // Calculate how many are revealed
  const revealedCount = seatingAssignment.filter((s, idx) => s !== null && revealState[idx]).length;
  if (revealedCount === students.length) {
    alert('모든 학생이 자리에 배치 완료되었습니다! 배치를 초기화하려면 [배치 초기화]를 클릭하세요.');
    return;
  }

  // If board assignment is empty, run solver first to generate the full layout
  const isEmpty = seatingAssignment.every(s => s === null);
  if (isEmpty) {
    const success = solveSeatingGrid();
    if (!success) {
      console.warn('CSP failed, fallback to best solution');
    }
    // Only reveal fixed seats at the beginning of roulette draw
    revealState.fill(false);
    settings.fixedSeats.forEach(fix => {
      if (fix.seatIndex < totalSeats) {
        revealState[fix.seatIndex] = true;
      }
    });
    saveAssignment();
    renderGrid();
  }

  // Gather list of students who are in seatingAssignment but revealState is false
  unrevealedStudents = [];
  for (let i = 0; i < totalSeats; i++) {
    if (seatingAssignment[i] !== null && !revealState[i]) {
      unrevealedStudents.push({
        student: seatingAssignment[i],
        seatIndex: i
      });
    }
  }

  if (unrevealedStudents.length === 0) {
    alert('룰렛으로 뽑을 학생이 남아있지 않습니다.');
    return;
  }

  rouletteWinnerText.textContent = '준비 완료! [회전 시작]을 눌러주세요.';
  rouletteWinnerText.classList.remove('win-glow');
  rouletteModal.classList.add('active');
  isSpinning = false;
  drawRouletteWheel(startAngle);
}

btnCloseRoulette.addEventListener('click', () => {
  if (isSpinning) return; // Prevent close during spin
  rouletteModal.classList.remove('active');
});

// Canvas Roulette Draw
function drawRouletteWheel(angle) {
  const numSlices = unrevealedStudents.length;
  const arc = Math.PI * 2 / numSlices;
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  const radius = canvas.width / 2 - 15;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Wheel background border
  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius + 5, 0, Math.PI * 2);
  ctx.stroke();

  const colors = [
    '#6366f1', // Indigo
    '#a855f7', // Purple
    '#06b6d4', // Cyan
    '#10b981', // Emerald
    '#f59e0b', // Amber
    '#ef4444'  // Rose
  ];

  for (let i = 0; i < numSlices; i++) {
    const sliceAngle = angle + i * arc;
    
    // Draw slice
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, radius, sliceAngle, sliceAngle + arc);
    ctx.lineTo(centerX, centerY);
    ctx.fill();

    // Draw division border
    ctx.strokeStyle = "rgba(10, 15, 30, 0.4)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Draw Student Name Radial Text
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px Inter";
    ctx.translate(centerX, centerY);
    ctx.rotate(sliceAngle + arc / 2);
    
    // Adjust text layout based on count
    const textX = radius / 2;
    ctx.textAlign = "right";
    ctx.fillText(unrevealedStudents[i].student.name, radius - 15, 5);
    ctx.restore();
  }

  // Draw Center pin cover
  ctx.fillStyle = "#090d16";
  ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(centerX, centerY, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

btnSpinWheel.addEventListener('click', () => {
  if (isSpinning || unrevealedStudents.length === 0) return;
  
  isSpinning = true;
  rouletteWinnerText.textContent = '돌아갑니다... ⚡';
  rouletteWinnerText.classList.remove('win-glow');

  // Pick a random winner from the list
  const winnerIndex = Math.floor(Math.random() * unrevealedStudents.length);
  targetWinnerStudent = unrevealedStudents[winnerIndex];

  // Animation constants
  const numSlices = unrevealedStudents.length;
  const arc = Math.PI * 2 / numSlices;

  // The pointer is at 270 degrees (-Math.PI / 2).
  // To align target winner index 'winnerIndex' to the pointer position:
  // targetAngle = -Math.PI / 2 - (winnerIndex * arc + arc/2)
  // Let's add multiple full spins (e.g. 5 to 7 full circles)
  const fullSpins = 6 + Math.floor(Math.random() * 3);
  const targetAngle = -Math.PI / 2 - (winnerIndex * arc + arc / 2) + (fullSpins * Math.PI * 2);
  
  const startAngleOffset = startAngle % (Math.PI * 2);
  const totalDelta = targetAngle - startAngleOffset;

  let startTimestamp = null;
  const duration = 4000; // 4 seconds spin time

  function animateWheel(timestamp) {
    if (!startTimestamp) startTimestamp = timestamp;
    const progress = Math.min((timestamp - startTimestamp) / duration, 1);

    // Easing Out Cubic
    const easeProgress = 1 - Math.pow(1 - progress, 3);
    const currentAngle = startAngleOffset + totalDelta * easeProgress;

    drawRouletteWheel(currentAngle);

    if (progress < 1) {
      rouletteAnimation = requestAnimationFrame(animateWheel);
    } else {
      // Done spinning
      startAngle = currentAngle;
      isSpinning = false;
      
      // Announce Winner
      const genderSymbol = targetWinnerStudent.student.gender === 'M' ? '♂️' : (targetWinnerStudent.student.gender === 'F' ? '♀️' : '👤');
      rouletteWinnerText.innerHTML = `🎉 <strong>${escapeHTML(targetWinnerStudent.student.name)}</strong> (${genderSymbol}) 당첨!`;
      rouletteWinnerText.classList.add('win-glow');

      // Update grid state: reveal winner's seat after 1.8s
      setTimeout(() => {
        revealState[targetWinnerStudent.seatIndex] = true;
        saveAssignment();
        renderGrid();
        updateStats();

        // Highlight seat momentarily
        const seatCards = document.querySelectorAll('.seat-card');
        const cardEl = seatCards[targetWinnerStudent.seatIndex];
        if (cardEl) {
          cardEl.classList.add('just-revealed');
          setTimeout(() => cardEl.classList.remove('just-revealed'), 1200);
        }

        rouletteModal.classList.remove('active');
      }, 1800);
    }
  }

  rouletteAnimation = requestAnimationFrame(animateWheel);
});

// --- Helpers ---
function shuffleArray(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
  );
}
