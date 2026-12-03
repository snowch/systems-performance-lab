(module
  ;; Three FIFO arrivals at logical ms 0, 1, 2.
  ;; Memory is exactly one page. Each row is four i32s:
  ;; request id, arrival, start, finish.
  (memory (export "memory") 1 1)
  (func (export "run") (param $service i32) (result i32)
    (local $i i32) (local $start i32) (local $free i32)
    (local $offset i32)
    (if (i32.or (i32.lt_s (local.get $service) (i32.const 1))
                (i32.gt_s (local.get $service) (i32.const 100)))
      (then (return (i32.const -1))))
    (loop $next
      (local.set $offset (i32.mul (local.get $i) (i32.const 16)))
      (local.set $start
        (select (local.get $free) (local.get $i)
          (i32.gt_s (local.get $free) (local.get $i))))
      (local.set $free (i32.add (local.get $start) (local.get $service)))
      (i32.store (local.get $offset) (i32.add (local.get $i) (i32.const 1)))
      (i32.store offset=4 (local.get $offset) (local.get $i))
      (i32.store offset=8 (local.get $offset) (local.get $start))
      (i32.store offset=12 (local.get $offset) (local.get $free))
      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br_if $next (i32.lt_s (local.get $i) (i32.const 3))))
    (i32.const 3)))
