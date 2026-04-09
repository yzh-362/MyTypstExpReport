"""
Typst compilation queue service with rate limiting and hard buffering.

This service implements:
1. Request queueing - prevents server overload from concurrent compilations
2. Hard rate limiting - minimum interval between compilations per user
3. Deduplication - ignores duplicate compilation requests
4. Concurrent compilation limit - max number of simultaneous compilations
"""
import asyncio
import time
from typing import Dict, Optional, Callable, Any
from dataclasses import dataclass, field
from enum import Enum
import hashlib

from services.compile_service import compile_service


class CompileStatus(Enum):
    PENDING = "pending"
    COMPILING = "compiling"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


@dataclass
class CompileTask:
    """Represents a compilation task in the queue."""
    task_id: str
    user_id: str
    typst_code: str
    config_toml: Optional[str]
    status: CompileStatus = CompileStatus.PENDING
    result: Optional[bytes] = None
    error: Optional[str] = None
    created_at: float = field(default_factory=time.time)
    started_at: Optional[float] = None
    completed_at: Optional[float] = None
    # Event to signal completion
    completion_event: asyncio.Event = field(default_factory=asyncio.Event)
    # Cancellation token for timeout handling
    cancel_event: asyncio.Event = field(default_factory=asyncio.Event)
    # Store the compilation subprocess for termination
    compile_process: Optional[Any] = None

    def __post_init__(self):
        if not self.task_id:
            # Generate task ID from content hash + timestamp
            content = f"{self.user_id}:{self.typst_code}:{self.created_at}"
            self.task_id = hashlib.sha256(content.encode()).hexdigest()[:16]

    def cancel(self):
        """Mark task as cancelled and signal cancellation."""
        self.status = CompileStatus.CANCELLED
        self.cancel_event.set()

    def is_cancelled(self) -> bool:
        """Check if task has been cancelled."""
        return self.cancel_event.is_set()


class CompileQueueService:
    """
    Compilation queue service with the following features:

    1. Per-user rate limiting: Minimum 2 seconds between compilations per user
    2. Global concurrent limit: Max 3 simultaneous compilations across all users
    3. Request deduplication: Duplicate requests (same code) return the same task
    4. Hard buffer: Requests exceeding limits are queued and processed in order
    """

    def __init__(
        self,
        max_concurrent: int = 3,
        min_interval_per_user: float = 2.0,  # seconds
        max_queue_size_per_user: int = 5
    ):
        self.max_concurrent = max_concurrent
        self.min_interval_per_user = min_interval_per_user
        self.max_queue_size_per_user = max_queue_size_per_user

        # Queue for pending tasks
        self._queue: asyncio.Queue[CompileTask] = asyncio.Queue()

        # Active tasks being compiled
        self._active_tasks: Dict[str, CompileTask] = {}

        # Completed tasks cache (task_id -> task)
        self._completed_tasks: Dict[str, CompileTask] = {}

        # Track last compilation time per user for rate limiting
        self._last_compile_time: Dict[str, float] = {}

        # Track pending task IDs per user for queue size limiting
        self._user_pending_count: Dict[str, int] = {}

        # Content hash to task ID mapping for deduplication
        self._content_hash_map: Dict[str, str] = {}

        # Semaphore for controlling concurrent compilations
        self._semaphore = asyncio.Semaphore(max_concurrent)

        # Background worker task
        self._worker_task: Optional[asyncio.Task] = None

        # Running flag
        self._running = False

    def start(self):
        """Start the queue processing worker."""
        if not self._running:
            self._running = True
            self._worker_task = asyncio.create_task(self._process_queue())

    def stop(self):
        """Stop the queue processing worker."""
        self._running = False
        if self._worker_task:
            self._worker_task.cancel()

    def _generate_content_hash(self, user_id: str, typst_code: str, config_toml: Optional[str]) -> str:
        """Generate a hash of the compilation content for deduplication."""
        content = f"{user_id}:{typst_code}:{config_toml or ''}"
        return hashlib.sha256(content.encode()).hexdigest()[:32]

    def _can_compile_now(self, user_id: str) -> bool:
        """Check if user can compile now based on rate limiting."""
        last_time = self._last_compile_time.get(user_id, 0)
        return (time.time() - last_time) >= self.min_interval_per_user

    def _get_wait_time(self, user_id: str) -> float:
        """Get the remaining wait time for a user."""
        last_time = self._last_compile_time.get(user_id, 0)
        elapsed = time.time() - last_time
        return max(0, self.min_interval_per_user - elapsed)

    async def submit_compile_request(
        self,
        user_id: str,
        typst_code: str,
        config_toml: Optional[str] = None
    ) -> CompileTask:
        """
        Submit a compilation request to the queue.

        Returns:
            CompileTask: The task object. Wait on task.completion_event to get notified.

        Raises:
            QueueFullError: If user's queue is full.
        """
        # Check for duplicate (same content already pending or recently completed)
        content_hash = self._generate_content_hash(user_id, typst_code, config_toml)

        # Check if there's already a pending or recently completed task for this content
        if content_hash in self._content_hash_map:
            task_id = self._content_hash_map[content_hash]

            # Check active tasks
            if task_id in self._active_tasks:
                return self._active_tasks[task_id]

            # Check completed tasks (within last 30 seconds)
            if task_id in self._completed_tasks:
                task = self._completed_tasks[task_id]
                if time.time() - task.completed_at < 30:
                    return task

        # Check user's queue size
        user_pending = self._user_pending_count.get(user_id, 0)
        if user_pending >= self.max_queue_size_per_user:
            # Queue is full - remove oldest pending task and create new one
            # This implements a "drop oldest" policy when queue is full
            raise QueueFullError(f"用户 {user_id} 的编译队列已满，请稍后再试")

        # Create new task
        task = CompileTask(
            task_id="",
            user_id=user_id,
            typst_code=typst_code,
            config_toml=config_toml
        )

        # Store content hash mapping
        self._content_hash_map[content_hash] = task.task_id

        # Update user pending count
        self._user_pending_count[user_id] = user_pending + 1

        # Add to queue
        await self._queue.put(task)

        return task

    async def _process_queue(self):
        """Background worker that processes the compilation queue."""
        while self._running:
            try:
                # Get next task from queue
                task = await self._queue.get()

                # Process the task with semaphore for concurrency control
                asyncio.create_task(self._compile_with_semaphore(task))

            except asyncio.CancelledError:
                break
            except Exception as e:
                print(f"Queue processing error: {e}")
                await asyncio.sleep(0.1)

    async def _compile_with_semaphore(self, task: CompileTask):
        """Compile a task with semaphore-controlled concurrency."""
        async with self._semaphore:
            await self._compile_task(task)

    async def _compile_task(self, task: CompileTask):
        """Execute a compilation task."""
        user_id = task.user_id

        try:
            # Check rate limiting - wait if necessary
            wait_time = self._get_wait_time(user_id)
            if wait_time > 0:
                await asyncio.sleep(wait_time)

            # Update task status
            task.status = CompileStatus.COMPILING
            task.started_at = time.time()
            self._active_tasks[task.task_id] = task

            # Decrement user pending count
            self._user_pending_count[user_id] = max(0, self._user_pending_count.get(user_id, 1) - 1)

            # Check if cancelled before starting compilation
            if task.is_cancelled():
                raise asyncio.CancelledError("Task was cancelled before compilation started")

            # Perform compilation with cancellation support
            result = await compile_service.compile_with_cancel(
                task.typst_code,
                task.config_toml,
                cancel_event=task.cancel_event
            )

            # Update task with success
            task.result = result
            task.status = CompileStatus.COMPLETED
            task.completed_at = time.time()

            # Update last compile time for rate limiting
            self._last_compile_time[user_id] = time.time()

            # Store in completed cache
            self._completed_tasks[task.task_id] = task

            # Clean up old completed tasks (keep last 100)
            if len(self._completed_tasks) > 100:
                oldest = sorted(
                    self._completed_tasks.items(),
                    key=lambda x: x[1].completed_at or 0
                )[:50]
                for task_id, _ in oldest:
                    del self._completed_tasks[task_id]

        except Exception as e:
            import traceback
            error_msg = str(e) if str(e).strip() else type(e).__name__
            full_error = f"{error_msg}\n\n详细堆栈:\n{traceback.format_exc()}"
            task.error = error_msg
            task.status = CompileStatus.FAILED
            task.completed_at = time.time()
            print(f"Compilation failed for task {task.task_id}: {full_error}")

        finally:
            # Remove from active tasks
            if task.task_id in self._active_tasks:
                del self._active_tasks[task.task_id]

            # Signal completion
            task.completion_event.set()

    async def get_task_status(self, task_id: str) -> Optional[CompileTask]:
        """Get the status of a task."""
        # Check active tasks
        if task_id in self._active_tasks:
            return self._active_tasks[task_id]

        # Check completed tasks
        if task_id in self._completed_tasks:
            return self._completed_tasks[task_id]

        return None

    def get_queue_stats(self) -> Dict[str, Any]:
        """Get current queue statistics."""
        return {
            "queue_size": self._queue.qsize(),
            "active_compilations": len(self._active_tasks),
            "completed_cache_size": len(self._completed_tasks),
            "max_concurrent": self.max_concurrent,
            "min_interval_per_user": self.min_interval_per_user,
        }


class QueueFullError(Exception):
    """Raised when a user's compilation queue is full."""
    pass


# Global instance
compile_queue_service = CompileQueueService()
