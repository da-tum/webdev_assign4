const Note = require('../models/Note');

/**
 * Middleware to verify that the requesting user owns the note specified in req.params.id
 * Admin users are granted override access.
 */
const checkNoteOwnership = async (req, res, next) => {
  try {
    const { id } = req.params;
    const note = await Note.findById(id);

    if (!note) {
      return res.status(404).json({ message: 'Note not found' });
    }

    if (note.owner.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        message: 'Access denied: You do not own this note'
      });
    }

    req.note = note;
    next();
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = checkNoteOwnership;
