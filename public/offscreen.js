let mediaStream = null
let mediaRecorder = null
let audioContext = null
let audioSource = null
let activeTabId = null
let chunkSequence = 0
let chunkStartedAtMs = 0
let chunkDurationMs = 10000
let segmentStopTimerId = 0
let stopReason = 'segment'

function arrayBufferToBase64(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer)
  let binary = ''

  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000))
  }

  return btoa(binary)
}

function pickAudioMimeType() {
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
  for (const candidate of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(candidate)) {
      return candidate
    }
  }
  return ''
}

function sendMessage(message) {
  chrome.runtime.sendMessage(message, () => {
    void chrome.runtime.lastError
  })
}

function clearSegmentStopTimer() {
  if (!segmentStopTimerId) {
    return
  }

  window.clearTimeout(segmentStopTimerId)
  segmentStopTimerId = 0
}

function teardownRecorder() {
  clearSegmentStopTimer()

  if (mediaRecorder) {
    mediaRecorder.ondataavailable = null
    mediaRecorder.onstop = null
    mediaRecorder = null
  }

  mediaStream?.getTracks().forEach((track) => track.stop())
  mediaStream = null

  audioSource?.disconnect()
  audioSource = null

  if (audioContext) {
    void audioContext.close()
  }
  audioContext = null

  activeTabId = null
  chunkSequence = 0
  chunkStartedAtMs = 0
  chunkDurationMs = 10000
  stopReason = 'segment'
}

function stopActiveRecorder(reason) {
  if (!mediaRecorder || mediaRecorder.state !== 'recording') {
    return false
  }

  stopReason = reason
  clearSegmentStopTimer()
  mediaRecorder.stop()
  return true
}

function startRecorderSegment() {
  if (!mediaStream || activeTabId === null) {
    return
  }

  const mimeType = pickAudioMimeType()
  const recorder = mimeType ? new MediaRecorder(mediaStream, { mimeType }) : new MediaRecorder(mediaStream)
  mediaRecorder = recorder
  chunkStartedAtMs = Date.now()

  recorder.addEventListener('dataavailable', async (event) => {
    if (!event.data || event.data.size === 0 || activeTabId === null) {
      return
    }

    const tabId = activeTabId
    const endedAtMs = Date.now()
    const startedAtMs = chunkStartedAtMs
    chunkSequence += 1
    const sequence = chunkSequence
    const mimeType = event.data.type || recorder.mimeType || 'audio/webm'
    const arrayBuffer = await event.data.arrayBuffer()
    sendMessage({
      target: 'background',
      type: 'offscreen-recording-chunk',
      tabId,
      sequence,
      startedAtMs,
      endedAtMs,
      mimeType,
      base64Audio: arrayBufferToBase64(arrayBuffer),
      byteLength: arrayBuffer.byteLength,
    })
  })

  recorder.addEventListener('stop', () => {
    const nextAction = stopReason
    stopReason = 'segment'

    if (nextAction === 'stop') {
      const tabIdToReport = activeTabId
      teardownRecorder()
      sendMessage({
        target: 'background',
        type: 'offscreen-recording-stopped',
        tabId: tabIdToReport,
      })
      return
    }

    startRecorderSegment()

    if (nextAction === 'flush') {
      sendMessage({
        target: 'background',
        type: 'offscreen-recording-flushed',
        tabId: activeTabId,
      })
    }
  })

  recorder.start()
  segmentStopTimerId = window.setTimeout(() => {
    stopActiveRecorder('segment')
  }, chunkDurationMs)
}

async function startRecording({ streamId, tabId, timesliceMs }) {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    await stopRecording()
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      mandatory: {
        chromeMediaSource: 'tab',
        chromeMediaSourceId: streamId,
      },
    },
    video: {
      mandatory: {
        chromeMediaSource: 'tab',
        chromeMediaSourceId: streamId,
      },
    },
  })

  const audioTracks = stream.getAudioTracks()
  if (!audioTracks.length) {
    stream.getTracks().forEach((track) => track.stop())
    throw new Error('No tab audio tracks were available from chrome.tabCapture.')
  }

  const audioOnlyStream = new MediaStream(audioTracks)
  mediaStream = audioOnlyStream
  activeTabId = tabId
  chunkSequence = 0
  chunkDurationMs = timesliceMs || 10000

  audioContext = new AudioContext()
  audioSource = audioContext.createMediaStreamSource(audioOnlyStream)
  audioSource.connect(audioContext.destination)

  startRecorderSegment()
  sendMessage({
    target: 'background',
    type: 'offscreen-recording-started',
    tabId,
  })
}

async function flushRecording() {
  if (!mediaRecorder || mediaRecorder.state !== 'recording' || activeTabId === null) {
    sendMessage({
      target: 'background',
      type: 'offscreen-recording-flushed',
      tabId: activeTabId,
    })
    return
  }
  stopActiveRecorder('flush')
}

async function stopRecording() {
  if (!mediaRecorder) {
    sendMessage({
      target: 'background',
      type: 'offscreen-recording-stopped',
      tabId: activeTabId,
    })
    teardownRecorder()
    return
  }

  if (mediaRecorder.state === 'inactive') {
    const tabId = activeTabId
    teardownRecorder()
    sendMessage({
      target: 'background',
      type: 'offscreen-recording-stopped',
      tabId,
    })
    return
  }

  stopActiveRecorder('stop')
}

chrome.runtime.onMessage.addListener((message) => {
  if (message?.target !== 'offscreen') {
    return undefined
  }

  if (message.type === 'start-recording') {
    void startRecording(message.data).catch((error) => {
      sendMessage({
        target: 'background',
        type: 'offscreen-recording-error',
        tabId: message.data?.tabId ?? activeTabId,
        error: error instanceof Error ? error.message : 'Unable to start offscreen recording.',
      })
      teardownRecorder()
    })
    return undefined
  }

  if (message.type === 'stop-recording') {
    void stopRecording().catch((error) => {
      sendMessage({
        target: 'background',
        type: 'offscreen-recording-error',
        tabId: activeTabId,
        error: error instanceof Error ? error.message : 'Unable to stop offscreen recording.',
      })
      teardownRecorder()
    })
    return undefined
  }

  if (message.type === 'flush-recording') {
    void flushRecording().catch((error) => {
      sendMessage({
        target: 'background',
        type: 'offscreen-recording-error',
        tabId: activeTabId,
        error: error instanceof Error ? error.message : 'Unable to flush offscreen recording.',
      })
    })
    return undefined
  }

  return undefined
})
