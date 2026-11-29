import React from 'react'
import Button from '../Button/Button'
import "./DeletePopup.scss"

export const DeletePopup = ({ deleteItem, setVisible, isDeleting = false, error = "" }) => {
    return (
        <div className="delete-popup">
            <h2 className="delete-popup__question">
                Are you sure you want to delete this item?
            </h2>
            {error && <p role="alert">{error}</p>}
            <div className="delete-popup__buttons">
                <Button
                    type="button"
                    onClick={() => { deleteItem() }}
                    text={isDeleting ? "Deleting..." : "Delete"}
                    disabled={isDeleting}
                    variant="primary"
                />
                <Button
                    type="button"
                    onClick={() => { setVisible(false) }}
                    text="Cancel"
                    disabled={isDeleting}
                    variant="secondary"
                />
            </div>
        </div>
    )
}
