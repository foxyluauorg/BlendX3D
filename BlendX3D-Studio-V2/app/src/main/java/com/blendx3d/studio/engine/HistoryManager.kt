package com.blendx3d.studio.engine

class HistoryManager(private val maxSteps: Int = 40) {
    private data class Entry(val label: String, val snapshot: Scene)

    private val undoStack = ArrayDeque<Entry>()
    private val redoStack = ArrayDeque<Entry>()

    fun clear() {
        undoStack.clear()
        redoStack.clear()
    }

    fun record(label: String, scene: Scene) {
        undoStack.addLast(Entry(label, scene.deepCopy()))
        while (undoStack.size > maxSteps) {
            undoStack.removeFirst()
        }
        redoStack.clear()
    }

    fun canUndo(): Boolean = undoStack.isNotEmpty()

    fun canRedo(): Boolean = redoStack.isNotEmpty()

    fun undo(currentScene: Scene): String? {
        if (undoStack.isEmpty()) return null
        val prev = undoStack.removeLast()
        redoStack.addLast(Entry(prev.label, currentScene.deepCopy()))
        currentScene.copyFrom(prev.snapshot)
        return prev.label
    }

    fun redo(currentScene: Scene): String? {
        if (redoStack.isEmpty()) return null
        val next = redoStack.removeLast()
        undoStack.addLast(Entry(next.label, currentScene.deepCopy()))
        currentScene.copyFrom(next.snapshot)
        return next.label
    }
}
