const ALGORITHMS = ['First Fit', 'Best Fit', 'Worst Fit'];
const MAX_MEMORY_SIZE = 1000000;
const MAX_PROCESS_ID_LENGTH = 10;

const state = {
    totalMemory: 0,
    blockSizes: [],
    blocks: [],
    requests: [],
    events: [],
    nextRequestNumber: 1,
    algorithm: 'First Fit',
    selectedKey: null
};

function createBlocks(blockSizes) {
    return blockSizes.map(function (size, index) {
        return { number: index + 1, size: size, processes: [] };
    });
}

function getUsedSpace(block) {
    let used = 0;
    for (const process of block.processes) {
        used += process.size;
    }
    return used;
}

function getFreeSpace(block) {
    return block.size - getUsedSpace(block);
}

function findBlockIndex(blocks, size, algorithm) {
    if (ALGORITHMS.indexOf(algorithm) === -1) {
        return -1;
    }
    let chosenIndex = -1;
    for (let i = 0; i < blocks.length; i++) {
        const freeSpace = getFreeSpace(blocks[i]);
        if (freeSpace < size) {
            continue;
        }
        if (algorithm === 'First Fit') {
            return i;
        }
        if (chosenIndex === -1) {
            chosenIndex = i;
            continue;
        }
        const chosenFreeSpace = getFreeSpace(blocks[chosenIndex]);
        if (algorithm === 'Best Fit' && freeSpace < chosenFreeSpace) {
            chosenIndex = i;
        }
        if (algorithm === 'Worst Fit' && freeSpace > chosenFreeSpace) {
            chosenIndex = i;
        }
    }
    return chosenIndex;
}

function getFailureReason(blocks, size) {
    let largestBlock = 0;
    let largestFree = 0;
    let totalFree = 0;
    for (const block of blocks) {
        const freeSpace = getFreeSpace(block);
        totalFree += freeSpace;
        if (block.size > largestBlock) {
            largestBlock = block.size;
        }
        if (freeSpace > largestFree) {
            largestFree = freeSpace;
        }
    }
    if (blocks.length === 0) {
        return 'No memory blocks are configured.';
    }
    if (size > largestBlock) {
        return 'Larger than the largest memory block (' + largestBlock + ' KB).';
    }
    if (size > totalFree) {
        return 'Insufficient free memory (' + totalFree + ' KB free).';
    }
    return 'No single block has ' + size + ' KB free. Total free memory is ' + totalFree + ' KB but the largest free piece is only ' + largestFree + ' KB (external fragmentation).';
}

function allocateProcess(blocks, request, algorithm) {
    const validSize = Number.isInteger(request.size) && request.size > 0;
    const blockIndex = validSize ? findBlockIndex(blocks, request.size, algorithm) : -1;
    if (blockIndex === -1) {
        return { success: false, blockIndex: -1, reason: validSize ? getFailureReason(blocks, request.size) : 'Invalid process size.' };
    }
    blocks[blockIndex].processes.push({ key: request.key, id: request.id, size: request.size });
    return { success: true, blockIndex: blockIndex, reason: '' };
}

function deallocateProcess(blocks, key) {
    for (const block of blocks) {
        for (let i = 0; i < block.processes.length; i++) {
            if (block.processes[i].key === key) {
                block.processes.splice(i, 1);
                return true;
            }
        }
    }
    return false;
}

function calculateStats(blocks) {
    let totalMemory = 0;
    let allocatedMemory = 0;
    let freeMemory = 0;
    let allocatedProcesses = 0;
    let freeBlocks = 0;
    let largestFreePiece = 0;
    for (const block of blocks) {
        const used = getUsedSpace(block);
        const free = block.size - used;
        totalMemory += block.size;
        allocatedMemory += used;
        freeMemory += free;
        allocatedProcesses += block.processes.length;
        if (free > 0) {
            freeBlocks++;
        }
        if (free > largestFreePiece) {
            largestFreePiece = free;
        }
    }
    const externalFragmentation = freeMemory - largestFreePiece;
    return {
        totalMemory: totalMemory,
        allocatedMemory: allocatedMemory,
        freeMemory: freeMemory,
        allocatedProcesses: allocatedProcesses,
        freeBlocks: freeBlocks,
        largestFreePiece: largestFreePiece,
        externalFragmentation: externalFragmentation,
        fragmentationPercent: freeMemory > 0 ? (externalFragmentation / freeMemory) * 100 : 0,
        utilizationPercent: totalMemory > 0 ? (allocatedMemory / totalMemory) * 100 : 0
    };
}

function runComparison(blockSizes, events) {
    return ALGORITHMS.map(function (algorithm) {
        const blocks = createBlocks(blockSizes);
        let successCount = 0;
        let failCount = 0;
        for (const event of events) {
            if (event.type === 'allocate') {
                const result = allocateProcess(blocks, { key: event.key, id: event.id, size: event.size }, algorithm);
                if (result.success) {
                    successCount++;
                } else {
                    failCount++;
                }
            } else if (event.type === 'deallocate') {
                deallocateProcess(blocks, event.key);
            }
        }
        const stats = calculateStats(blocks);
        return {
            algorithm: algorithm,
            successCount: successCount,
            failCount: failCount,
            utilizationPercent: stats.utilizationPercent,
            freeMemory: stats.freeMemory,
            externalFragmentation: stats.externalFragmentation,
            fragmentationPercent: stats.fragmentationPercent
        };
    });
}

function parseSize(text, label) {
    const trimmed = String(text).trim();
    if (trimmed === '') {
        return { error: label + ' is required.' };
    }
    if (/^-/.test(trimmed)) {
        return { error: label + ' cannot be negative.' };
    }
    if (!/^\d+$/.test(trimmed)) {
        return { error: label + ' must be a whole number (digits only).' };
    }
    const value = Number(trimmed);
    if (value === 0) {
        return { error: label + ' cannot be zero.' };
    }
    if (value > MAX_MEMORY_SIZE) {
        return { error: label + ' cannot be more than ' + MAX_MEMORY_SIZE + ' KB.' };
    }
    return { value: value };
}

function validateProcessId(text) {
    const trimmed = String(text).trim();
    if (trimmed === '') {
        return { error: 'Process ID is required.' };
    }
    if (trimmed.length > MAX_PROCESS_ID_LENGTH) {
        return { error: 'Process ID can have at most ' + MAX_PROCESS_ID_LENGTH + ' characters.' };
    }
    if (!/^[A-Za-z0-9_-]+$/.test(trimmed)) {
        return { error: 'Process ID may contain only letters, digits, hyphen and underscore.' };
    }
    return { value: trimmed };
}

function sumOf(numbers) {
    let total = 0;
    for (const number of numbers) {
        total += number;
    }
    return total;
}

function hasSimulationStarted() {
    return state.requests.length > 0;
}

function isMemoryReady() {
    return state.totalMemory > 0 && state.blockSizes.length > 0 && sumOf(state.blockSizes) === state.totalMemory;
}

function findAllocatedRequestById(id) {
    const lowerId = id.toLowerCase();
    for (const request of state.requests) {
        if (request.status === 'Allocated' && request.id.toLowerCase() === lowerId) {
            return request;
        }
    }
    return null;
}

function findRequestByKey(key) {
    for (const request of state.requests) {
        if (request.key === key) {
            return request;
        }
    }
    return null;
}

function setTotalMemory(text) {
    if (hasSimulationStarted()) {
        return { ok: false, text: 'Reset the simulation before changing the memory configuration.' };
    }
    const parsed = parseSize(text, 'Total memory');
    if (parsed.error) {
        return { ok: false, text: parsed.error };
    }
    const partitioned = sumOf(state.blockSizes);
    if (parsed.value < partitioned) {
        return { ok: false, text: 'Total memory cannot be smaller than the blocks already created (' + partitioned + ' KB).' };
    }
    state.totalMemory = parsed.value;
    return { ok: true, text: 'Total memory set to ' + parsed.value + ' KB.' };
}

function addBlock(text) {
    if (hasSimulationStarted()) {
        return { ok: false, text: 'Reset the simulation before changing the memory configuration.' };
    }
    if (state.totalMemory === 0) {
        return { ok: false, text: 'Set the total memory first.' };
    }
    const parsed = parseSize(text, 'Block size');
    if (parsed.error) {
        return { ok: false, text: parsed.error };
    }
    const remaining = state.totalMemory - sumOf(state.blockSizes);
    if (remaining === 0) {
        return { ok: false, text: 'All memory is already divided into blocks.' };
    }
    if (parsed.value > remaining) {
        return { ok: false, text: 'Block size (' + parsed.value + ' KB) is more than the memory not yet divided (' + remaining + ' KB).' };
    }
    state.blockSizes.push(parsed.value);
    state.blocks = createBlocks(state.blockSizes);
    return { ok: true, text: 'Block ' + state.blockSizes.length + ' of ' + parsed.value + ' KB added.' };
}

function removeBlock(index) {
    if (hasSimulationStarted()) {
        return { ok: false, text: 'Reset the simulation before changing the memory configuration.' };
    }
    if (!Number.isInteger(index) || index < 0 || index >= state.blockSizes.length) {
        return { ok: false, text: 'That block does not exist.' };
    }
    state.blockSizes.splice(index, 1);
    state.blocks = createBlocks(state.blockSizes);
    return { ok: true, text: 'Block removed. Remaining blocks were renumbered.' };
}

function clearConfiguration() {
    state.totalMemory = 0;
    state.blockSizes = [];
    state.blocks = [];
    resetSimulation();
}

function resetSimulation() {
    state.blocks = createBlocks(state.blockSizes);
    state.requests = [];
    state.events = [];
    state.nextRequestNumber = 1;
    state.selectedKey = null;
}

function addProcess(idText, sizeText) {
    if (!isMemoryReady()) {
        const remaining = state.totalMemory - sumOf(state.blockSizes);
        if (state.totalMemory === 0) {
            return { ok: false, text: 'Configure the memory first: set the total memory and add blocks.' };
        }
        if (state.blockSizes.length === 0 || remaining > 0) {
            return { ok: false, text: 'Divide all memory into blocks first (' + remaining + ' KB not yet divided).' };
        }
    }
    const idResult = validateProcessId(idText);
    if (idResult.error) {
        return { ok: false, text: idResult.error };
    }
    const sizeResult = parseSize(sizeText, 'Process size');
    if (sizeResult.error) {
        return { ok: false, text: sizeResult.error };
    }
    if (findAllocatedRequestById(idResult.value)) {
        return { ok: false, text: 'Process ID "' + idResult.value + '" is already allocated. Use a different ID or deallocate it first.' };
    }

    const request = {
        key: state.nextRequestNumber,
        id: idResult.value,
        size: sizeResult.value,
        algorithm: state.algorithm,
        status: 'Failed',
        blockNumber: null,
        detail: ''
    };
    state.nextRequestNumber++;

    const result = allocateProcess(state.blocks, request, state.algorithm);
    state.events.push({ type: 'allocate', key: request.key, id: request.id, size: request.size });
    if (result.success) {
        request.status = 'Allocated';
        request.blockNumber = state.blocks[result.blockIndex].number;
        request.detail = 'Placed in Block ' + request.blockNumber;
        state.requests.push(request);
        return { ok: true, text: request.id + ' (' + request.size + ' KB) allocated to Block ' + request.blockNumber + ' using ' + state.algorithm + '.' };
    }
    request.detail = result.reason;
    state.requests.push(request);
    return { ok: false, text: request.id + ' (' + request.size + ' KB) could not be allocated. ' + result.reason, failedRequest: true };
}

function deallocateByKey(key) {
    if (key === null || key === undefined || key === '') {
        return { ok: false, text: 'Select an allocated process first.' };
    }
    const request = findRequestByKey(Number(key));
    if (!request) {
        return { ok: false, text: 'That process does not exist.' };
    }
    if (request.status !== 'Allocated') {
        return { ok: false, text: 'Process ' + request.id + ' is not allocated, so it cannot be deallocated.' };
    }
    const released = deallocateProcess(state.blocks, request.key);
    if (!released) {
        return { ok: false, text: 'Process ' + request.id + ' was not found in memory.' };
    }
    request.status = 'Deallocated';
    request.detail = 'Released from Block ' + request.blockNumber;
    state.events.push({ type: 'deallocate', key: request.key });
    if (state.selectedKey === request.key) {
        state.selectedKey = null;
    }
    return { ok: true, text: 'Process ' + request.id + ' deallocated. ' + request.size + ' KB returned to Block ' + request.blockNumber + '.' };
}

function formatPercent(value) {
    return value.toFixed(1) + '%';
}

function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) {
        element.className = className;
    }
    if (text !== undefined) {
        element.textContent = text;
    }
    return element;
}

function showMessage(elementId, ok, text) {
    const element = document.getElementById(elementId);
    element.hidden = false;
    element.className = 'message ' + (ok ? 'success' : 'error');
    element.textContent = text;
}

function clearMessages() {
    for (const id of ['configMessage', 'processMessage', 'deallocateMessage']) {
        const element = document.getElementById(id);
        element.hidden = true;
        element.textContent = '';
    }
}

function renderDashboard() {
    const stats = calculateStats(state.blocks);
    const attempts = state.requests.length;
    let successes = 0;
    for (const request of state.requests) {
        if (request.status !== 'Failed') {
            successes++;
        }
    }
    document.getElementById('currentAlgorithmLabel').textContent = state.algorithm;
    document.getElementById('statTotal').textContent = state.totalMemory + ' KB';
    document.getElementById('statAllocated').textContent = stats.allocatedMemory + ' KB';
    document.getElementById('statFree').textContent = stats.freeMemory + ' KB';
    document.getElementById('statProcesses').textContent = stats.allocatedProcesses;
    document.getElementById('statFreeBlocks').textContent = stats.freeBlocks;
    document.getElementById('statFragmentation').textContent = stats.externalFragmentation + ' KB';
    document.getElementById('statFragmentationNote').textContent = formatPercent(stats.fragmentationPercent) + ' of free memory';
    if (attempts === 0) {
        document.getElementById('statSuccessRate').textContent = 'N/A';
        document.getElementById('statSuccessNote').textContent = 'No requests yet';
    } else {
        document.getElementById('statSuccessRate').textContent = formatPercent((successes / attempts) * 100);
        document.getElementById('statSuccessNote').textContent = successes + ' of ' + attempts + ' requests succeeded';
    }

    const notice = document.getElementById('setupNotice');
    if (isMemoryReady()) {
        notice.hidden = true;
    } else {
        notice.hidden = false;
        notice.textContent = 'Memory is not fully configured yet. Go to Memory Configuration, set the total memory and divide it into blocks.';
    }
}

function renderConfiguration() {
    const partitioned = sumOf(state.blockSizes);
    document.getElementById('configTotal').textContent = state.totalMemory + ' KB';
    document.getElementById('configPartitioned').textContent = partitioned + ' KB';
    document.getElementById('configRemaining').textContent = (state.totalMemory - partitioned) + ' KB';

    const body = document.getElementById('blockTableBody');
    body.innerHTML = '';
    if (state.blockSizes.length === 0) {
        const row = createElement('tr');
        const cell = createElement('td', 'empty-cell', 'No blocks created yet.');
        cell.colSpan = 3;
        row.appendChild(cell);
        body.appendChild(row);
        return;
    }
    state.blockSizes.forEach(function (size, index) {
        const row = createElement('tr');
        row.appendChild(createElement('td', '', 'Block ' + (index + 1)));
        row.appendChild(createElement('td', '', String(size)));
        const actionCell = createElement('td');
        const button = createElement('button', 'btn btn-secondary btn-small', 'Remove');
        button.type = 'button';
        button.addEventListener('click', function () {
            const result = removeBlock(index);
            clearMessages();
            showMessage('configMessage', result.ok, result.text);
            renderAll();
        });
        actionCell.appendChild(button);
        row.appendChild(actionCell);
        body.appendChild(row);
    });
}

function renderRequests() {
    const body = document.getElementById('requestTableBody');
    body.innerHTML = '';
    if (state.requests.length === 0) {
        const row = createElement('tr');
        const cell = createElement('td', 'empty-cell', 'No process requests yet.');
        cell.colSpan = 6;
        row.appendChild(cell);
        body.appendChild(row);
    }
    for (const request of state.requests) {
        const row = createElement('tr', request.key === state.selectedKey ? 'selected-row' : '');
        row.appendChild(createElement('td', '', '#' + request.key));
        row.appendChild(createElement('td', '', request.id));
        row.appendChild(createElement('td', '', String(request.size)));
        row.appendChild(createElement('td', '', request.algorithm));
        const statusCell = createElement('td');
        statusCell.appendChild(createElement('span', 'badge badge-' + request.status.toLowerCase(), request.status));
        row.appendChild(statusCell);
        row.appendChild(createElement('td', '', request.detail));
        body.appendChild(row);
    }

    const select = document.getElementById('deallocateSelect');
    select.innerHTML = '';
    const placeholder = createElement('option', '', 'Select a process');
    placeholder.value = '';
    select.appendChild(placeholder);
    for (const request of state.requests) {
        if (request.status === 'Allocated') {
            const option = createElement('option', '', request.id + ' (' + request.size + ' KB, Block ' + request.blockNumber + ')');
            option.value = String(request.key);
            select.appendChild(option);
        }
    }
    select.value = state.selectedKey === null ? '' : String(state.selectedKey);
}

function renderVisualization() {
    const view = document.getElementById('memoryView');
    view.innerHTML = '';
    if (state.blocks.length === 0) {
        view.appendChild(createElement('p', 'failed-empty', 'No memory blocks to show. Configure memory first.'));
    }
    let largestBlockSize = 0;
    for (const block of state.blocks) {
        if (block.size > largestBlockSize) {
            largestBlockSize = block.size;
        }
    }
    for (const block of state.blocks) {
        const used = getUsedSpace(block);
        const free = block.size - used;
        const row = createElement('div', 'block-row');
        row.appendChild(createElement('div', 'block-title', 'Block ' + block.number + ' \u2014 ' + block.size + ' KB (used ' + used + ' KB, free ' + free + ' KB)'));
        const bar = createElement('div', 'block-bar');
        bar.style.width = (block.size / largestBlockSize * 100) + '%';
        for (const process of block.processes) {
            const segment = createElement('button', 'segment segment-allocated' + (process.key === state.selectedKey ? ' segment-selected' : ''), process.id + ' (' + process.size + ' KB)');
            segment.type = 'button';
            segment.style.flexGrow = process.size;
            segment.title = 'Process ' + process.id + ': ' + process.size + ' KB. Click to select.';
            segment.addEventListener('click', function () {
                state.selectedKey = process.key;
                renderAll();
            });
            bar.appendChild(segment);
        }
        if (free > 0) {
            const freeSegment = createElement('div', 'segment segment-free', 'Free ' + free + ' KB');
            freeSegment.style.flexGrow = free;
            freeSegment.title = 'Free: ' + free + ' KB';
            bar.appendChild(freeSegment);
        }
        row.appendChild(bar);
        view.appendChild(row);
    }

    const failedView = document.getElementById('failedView');
    failedView.innerHTML = '';
    let failedCount = 0;
    for (const request of state.requests) {
        if (request.status === 'Failed') {
            failedCount++;
            const chip = createElement('span', 'failed-chip', request.id + ' (' + request.size + ' KB)');
            chip.title = request.detail;
            failedView.appendChild(chip);
        }
    }
    if (failedCount === 0) {
        failedView.appendChild(createElement('span', 'failed-empty', 'No failed requests.'));
    }
}

function renderComparison() {
    const body = document.getElementById('comparisonTableBody');
    const summary = document.getElementById('comparisonSummary');
    body.innerHTML = '';
    if (state.events.length === 0) {
        summary.textContent = 'Add process requests to compare the algorithms.';
        const row = createElement('tr');
        const cell = createElement('td', 'empty-cell', 'No requests to compare yet.');
        cell.colSpan = 4;
        row.appendChild(cell);
        body.appendChild(row);
        return;
    }
    const results = runComparison(state.blockSizes, state.events);
    const rows = [
        ['Successful allocations', function (r) { return String(r.successCount); }],
        ['Failed allocations', function (r) { return String(r.failCount); }],
        ['Memory utilization', function (r) { return formatPercent(r.utilizationPercent); }],
        ['Remaining free memory', function (r) { return r.freeMemory + ' KB'; }],
        ['External fragmentation', function (r) { return r.externalFragmentation + ' KB (' + formatPercent(r.fragmentationPercent) + ' of free)'; }]
    ];
    for (const rowDefinition of rows) {
        const row = createElement('tr');
        row.appendChild(createElement('th', '', rowDefinition[0]));
        for (const result of results) {
            row.appendChild(createElement('td', '', rowDefinition[1](result)));
        }
        body.appendChild(row);
    }
    let bestCount = 0;
    for (const result of results) {
        if (result.successCount > bestCount) {
            bestCount = result.successCount;
        }
    }
    const bestNames = results.filter(function (r) { return r.successCount === bestCount; }).map(function (r) { return r.algorithm; });
    summary.textContent = 'Most successful allocations (' + bestCount + '): ' + bestNames.join(', ') + '.';
}

function renderAll() {
    renderDashboard();
    renderConfiguration();
    renderRequests();
    renderVisualization();
    renderComparison();
}

function handleResult(messageId, result, inputIdToFocus) {
    clearMessages();
    showMessage(messageId, result.ok, result.text);
    renderAll();
    if (inputIdToFocus) {
        document.getElementById(inputIdToFocus).focus();
    }
}

function setupEventListeners() {
    document.getElementById('totalMemoryForm').addEventListener('submit', function (event) {
        event.preventDefault();
        const input = document.getElementById('totalMemoryInput');
        const result = setTotalMemory(input.value);
        if (result.ok) {
            input.value = '';
        }
        handleResult('configMessage', result);
    });

    document.getElementById('blockForm').addEventListener('submit', function (event) {
        event.preventDefault();
        const input = document.getElementById('blockSizeInput');
        const result = addBlock(input.value);
        if (result.ok) {
            input.value = '';
        }
        handleResult('configMessage', result, 'blockSizeInput');
    });

    document.getElementById('clearConfigButton').addEventListener('click', function () {
        clearConfiguration();
        handleResult('configMessage', { ok: true, text: 'Configuration and simulation cleared.' });
    });

    document.getElementById('algorithmSelect').addEventListener('change', function (event) {
        state.algorithm = event.target.value;
        renderAll();
    });

    document.getElementById('processForm').addEventListener('submit', function (event) {
        event.preventDefault();
        const idInput = document.getElementById('processIdInput');
        const sizeInput = document.getElementById('processSizeInput');
        const result = addProcess(idInput.value, sizeInput.value);
        if (result.ok || result.failedRequest) {
            idInput.value = '';
            sizeInput.value = '';
        }
        handleResult('processMessage', result, 'processIdInput');
    });

    document.getElementById('deallocateSelect').addEventListener('change', function (event) {
        state.selectedKey = event.target.value === '' ? null : Number(event.target.value);
        renderAll();
    });

    document.getElementById('deallocateForm').addEventListener('submit', function (event) {
        event.preventDefault();
        const result = deallocateByKey(document.getElementById('deallocateSelect').value);
        handleResult('deallocateMessage', result);
    });

    document.getElementById('resetSimulationButton').addEventListener('click', function () {
        resetSimulation();
        handleResult('processMessage', { ok: true, text: 'Simulation reset. Memory configuration was kept.' });
    });
}

if (typeof document !== 'undefined') {
    setupEventListeners();
    renderAll();
}

if (typeof module !== 'undefined') {
    module.exports = {
        state: state,
        createBlocks: createBlocks,
        findBlockIndex: findBlockIndex,
        allocateProcess: allocateProcess,
        deallocateProcess: deallocateProcess,
        calculateStats: calculateStats,
        runComparison: runComparison,
        parseSize: parseSize,
        validateProcessId: validateProcessId,
        setTotalMemory: setTotalMemory,
        addBlock: addBlock,
        removeBlock: removeBlock,
        clearConfiguration: clearConfiguration,
        resetSimulation: resetSimulation,
        addProcess: addProcess,
        deallocateByKey: deallocateByKey
    };
}

