import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, ArrowUp, ArrowDown, Users, RotateCcw } from 'lucide-react';
import { DEFAULT_STAFF_LIST, STAFF_ROLE_PRESETS } from '../data/defaultData';

export default function StaffModal({ isOpen, onClose, staff = [], onSaveStaff }) {
  const [draft, setDraft] = useState([]);
  const [newName, setNewName] = useState('');
  const [newPosition, setNewPosition] = useState('RNชำนาญการ');

  useEffect(() => {
    if (isOpen) {
      setDraft(staff.map((s) => ({ ...s })));
      setNewName('');
      setNewPosition('RNชำนาญการ');
    }
  }, [isOpen, staff]);

  if (!isOpen) return null;

  const handleFieldChange = (id, field, value) => {
    setDraft((prev) =>
      prev.map((member) => (member.id === id ? { ...member, [field]: value } : member))
    );
  };

  const handleAddMember = (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const newId = `staff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setDraft((prev) => [
      ...prev,
      {
        id: newId,
        name: trimmed,
        position: newPosition.trim() || 'RNชำนาญการ',
        entries: { morning: {}, afternoon: {}, night: {} },
        highlights: {},
      },
    ]);
    setNewName('');
  };

  const handleDelete = (id) => {
    setDraft((prev) => prev.filter((member) => member.id !== id));
  };

  const handleMove = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= draft.length) return;
    setDraft((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleApplyPreset = (preset) => {
    if (
      !window.confirm(
        `ต้องการโหลดรายชื่อกลุ่ม "${preset.label}" จากฐานข้อมูลห้องผ่าตัดหรือไม่? (ข้อมูลตัวเลขของคนที่ชื่อตรงกันจะยังคงอยู่)`
      )
    ) {
      return;
    }
    const existingByName = new Map(draft.map((s) => [s.name.trim(), s]));
    const filtered = DEFAULT_STAFF_LIST.filter(preset.filter).map((def) => {
      const found = existingByName.get(def.name.trim());
      if (found) return { ...found, position: found.position || def.position };
      return {
        ...def,
        entries: { morning: {}, afternoon: {}, night: {} },
        highlights: {},
      };
    });
    setDraft(filtered);
  };

  const handleSave = () => {
    onSaveStaff(draft);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel staff-modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <Users size={20} />
            <h2>จัดการรายชื่อเจ้าหน้าที่ ({draft.length} คน)</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="ปิด">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {/* Quick group presets from existing OR staff directory */}
          <div className="staff-preset-bar">
            <span className="staff-preset-label">โหลดรายชื่อตามกลุ่ม:</span>
            {STAFF_ROLE_PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                className="btn btn-ghost-sm staff-preset-chip"
                onClick={() => handleApplyPreset(preset)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Add new staff form */}
          <form className="staff-add-form" onSubmit={handleAddMember}>
            <input
              type="text"
              className="form-input"
              placeholder="ชื่อ - สกุล เจ้าหน้าที่ใหม่..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <input
              type="text"
              className="form-input staff-pos-input"
              placeholder="ตำแหน่ง"
              value={newPosition}
              onChange={(e) => setNewPosition(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={!newName.trim()}>
              <Plus size={16} />
              <span>เพิ่มรายชื่อ</span>
            </button>
          </form>

          {/* Staff list */}
          <div className="staff-list-container">
            {draft.length === 0 ? (
              <div className="staff-empty">ยังไม่มีรายชื่อเจ้าหน้าที่ กรุณาเพิ่มด้านบน</div>
            ) : (
              draft.map((member, idx) => (
                <div key={member.id} className="staff-row-item">
                  <span className="staff-row-num">{idx + 1}</span>
                  <input
                    type="text"
                    className="form-input staff-row-name"
                    value={member.name}
                    onChange={(e) => handleFieldChange(member.id, 'name', e.target.value)}
                    placeholder="ชื่อ - สกุล"
                  />
                  <input
                    type="text"
                    className="form-input staff-row-pos"
                    value={member.position}
                    onChange={(e) => handleFieldChange(member.id, 'position', e.target.value)}
                    placeholder="ตำแหน่ง"
                  />
                  <div className="staff-row-actions">
                    <button
                      type="button"
                      className="icon-btn-sm"
                      onClick={() => handleMove(idx, -1)}
                      disabled={idx === 0}
                      title="เลื่อนขึ้น"
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn-sm"
                      onClick={() => handleMove(idx, 1)}
                      disabled={idx === draft.length - 1}
                      title="เลื่อนลง"
                    >
                      <ArrowDown size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn-sm icon-btn-danger"
                      onClick={() => handleDelete(member.id)}
                      title="ลบรายชื่อ"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => handleApplyPreset(STAFF_ROLE_PRESETS[0])}
          >
            <RotateCcw size={15} />
            <span>คืนค่ารายชื่อทั้งหมด (48 คน)</span>
          </button>
          <div className="modal-footer-right">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              ยกเลิก
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSave}>
              บันทึกรายชื่อ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
