from fastapi import APIRouter, Depends, HTTPException, status

from learningassistant_app.backend.app.api.dependencies import get_file_service
from learningassistant_app.backend.app.models.files import (
    FileContent,
    FileContentUpdate,
    FileCreate,
    FileMove,
    FileNode,
    FileOperationResult,
    FileRename,
)
from learningassistant_app.backend.app.services.file_service import FileService


router = APIRouter(prefix="/files", tags=["files"])


@router.get("", response_model=list[FileNode])
async def list_files(
    file_service: FileService = Depends(get_file_service),
) -> list[FileNode]:
    try:
        return await file_service.list_files()
    except OSError as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="The document workspace could not be read.",
        ) from error


@router.get("/content", response_model=FileContent)
async def read_markdown(
    path: str,
    file_service: FileService = Depends(get_file_service),
) -> FileContent:
    try:
        canonical_path, content = await file_service.read_markdown(path)
    except FileNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Markdown file not found.") from error
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error
    except OSError as error:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="The Markdown file could not be read.") from error
    return FileContent(path=canonical_path, content=content)


@router.put("/content", response_model=FileOperationResult)
async def save_markdown(
    request: FileContentUpdate,
    file_service: FileService = Depends(get_file_service),
) -> FileOperationResult:
    try:
        canonical_path = await file_service.save_markdown(request.path, request.content)
    except FileNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Markdown file not found.") from error
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error
    except OSError as error:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="The Markdown file could not be saved.") from error
    return FileOperationResult(path=canonical_path, message=f"Saved {canonical_path} successfully.")


@router.post("", response_model=FileOperationResult, status_code=status.HTTP_201_CREATED)
async def create_item(
    request: FileCreate,
    file_service: FileService = Depends(get_file_service),
) -> FileOperationResult:
    try:
        canonical_path = await file_service.create_item(request.path, request.is_folder)
    except FileExistsError as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A file or folder with that name already exists.") from error
    except FileNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="The parent folder does not exist.") from error
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error
    except OSError as error:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="The file or folder could not be created.") from error
    item_type = "folder" if request.is_folder else "file"
    return FileOperationResult(path=canonical_path, message=f"Created {item_type} {canonical_path} successfully.")


@router.put("/rename", response_model=FileOperationResult)
async def rename_item(
    request: FileRename,
    file_service: FileService = Depends(get_file_service),
) -> FileOperationResult:
    try:
        canonical_path = await file_service.rename_item(request.old_path, request.new_path)
    except FileNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="The source or destination folder was not found.") from error
    except FileExistsError as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A file or folder with that name already exists.") from error
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error
    except OSError as error:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="The file or folder could not be renamed.") from error
    return FileOperationResult(path=canonical_path, message=f"Renamed to {canonical_path} successfully.")


@router.post("/move", response_model=FileOperationResult)
async def move_item(
    request: FileMove,
    file_service: FileService = Depends(get_file_service),
) -> FileOperationResult:
    try:
        canonical_path = await file_service.move_item(
            request.source_path,
            request.destination_folder_path,
        )
    except FileNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="The source or destination folder was not found.") from error
    except FileExistsError as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A file or folder with that name already exists in the destination.") from error
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error
    except OSError as error:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="The file or folder could not be moved.") from error
    return FileOperationResult(path=canonical_path, message=f"Moved to {canonical_path} successfully.")


@router.delete("", response_model=FileOperationResult)
async def delete_item(
    path: str,
    file_service: FileService = Depends(get_file_service),
) -> FileOperationResult:
    try:
        canonical_path = await file_service.delete_item(path)
    except FileNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File or folder not found.") from error
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error
    except OSError as error:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="The file or folder could not be moved to trash.") from error
    return FileOperationResult(path=canonical_path, message=f"Moved {canonical_path} to trash successfully.")
